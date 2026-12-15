name: npm plugin release
on:
  pull_request:
  push:
    branches: ['**']
    tags: ['v*']
  workflow_dispatch:
    inputs:
      tag:
        description: Existing annotated tag to publish or resume (vX.Y.Z)
        required: true
        type: string
permissions: {}
concurrency:
  group: npm-plugin-${{ inputs.tag && format('refs/tags/{0}', inputs.tag) || github.ref }}
  cancel-in-progress: false
env:
  PACKAGE_NAME: '__NPM_PACKAGE__'
  RELEASE_TAG: ${{ inputs.tag || github.ref_name }}
  REGISTRY: https://registry.npmjs.org/
jobs:
  verify:
    permissions:
      contents: read
    runs-on: ubuntu-latest
    outputs:
      integrity: ${{ steps.pack.outputs.integrity }}
      commit: ${{ steps.source.outputs.commit }}
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
          persist-credentials: false
      - name: Verify release tag and source
        id: source
        if: github.event_name == 'workflow_dispatch' || (github.event_name == 'push' && github.ref_type == 'tag')
        env:
          DEFAULT_BRANCH: ${{ github.event.repository.default_branch }}
          GH_TOKEN: ${{ github.token }}
        run: |
          set -euo pipefail
          [[ "$RELEASE_TAG" =~ ^v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$ ]]
          if [[ "$GITHUB_EVENT_NAME" == workflow_dispatch ]]; then
            [[ "$GITHUB_REF" == "refs/heads/$DEFAULT_BRANCH" ]]
          fi
          tag=$(gh api "repos/$GITHUB_REPOSITORY/git/ref/tags/$RELEASE_TAG" --jq '.object | select(.type == "tag") | .sha')
          [[ "$tag" =~ ^[a-f0-9]{40}$ ]]
          commit=$(gh api "repos/$GITHUB_REPOSITORY/git/tags/$tag" --jq '.object | select(.type == "commit") | .sha')
          [[ "$commit" =~ ^[a-f0-9]{40}$ ]]
          if [[ "$GITHUB_EVENT_NAME" == push ]]; then [[ "$commit" == "$GITHUB_SHA" ]]; fi
          git merge-base --is-ancestor "$commit" "refs/remotes/origin/$DEFAULT_BRANCH"
          git checkout --detach "$commit"
          echo "commit=$commit" >> "$GITHUB_OUTPUT"
      - uses: actions/setup-node@v4
        with:
          node-version: 24
      - name: Run project checks
        run: |
          set -euo pipefail
          if [[ -f package-lock.json || -f npm-shrinkwrap.json ]]; then npm ci; else npm install --no-package-lock; fi
          npm run build --if-present
          npm test
          npm run check:package --if-present
      - name: Pack once and check contents
        id: pack
        env:
          RELEASE_COMMIT: ${{ steps.source.outputs.commit }}
        run: |
          set -euo pipefail
          # Keep repository automation out of packages without a files allowlist.
          if [[ -d .github && ! -e .github/.npmignore ]]; then
            (set -C; printf '*\n' > .github/.npmignore)
            trap 'rm -f .github/.npmignore' EXIT
          fi
          npm pack --json --ignore-scripts --pack-destination "$RUNNER_TEMP" > "$RUNNER_TEMP/info.json"
          node --input-type=module <<'NODE'
          import fs from 'node:fs';
          import {createHash} from 'node:crypto';
          import assert from 'node:assert/strict';
          const {RUNNER_TEMP: dir, PACKAGE_NAME, RELEASE_TAG, RELEASE_COMMIT, GITHUB_OUTPUT} = process.env;
          const pkg = JSON.parse(fs.readFileSync('package.json'));
          const packs = JSON.parse(fs.readFileSync(`${dir}/info.json`));
          assert.equal(packs.length, 1);
          const [pack] = packs;
          assert(!pkg.private && pkg.name === PACKAGE_NAME && pack.name === PACKAGE_NAME);
          assert.equal(pack.version, pkg.version);
          assert(/^[\w.-]+\.tgz$/.test(pack.filename));
          if (RELEASE_COMMIT) {
            assert.equal(`v${pkg.version}`, RELEASE_TAG);
            if (fs.existsSync('CHANGELOG.md')) {
              assert(fs.readFileSync('CHANGELOG.md','utf8').split(/\r?\n/).some(line => line.split(/\s+/).slice(0,2).join(' ') === `## [${pkg.version}]`), 'Missing changelog entry');
            }
          }
          const paths = new Set(pack.files.map(f => f.path));
          for (const name of paths) assert(!/(^|\/)(\.env(\..*)?|\.npmrc|\.dsh|\.git|\.github|\.session-recovery)(\/|$)|\.(pem|key|p12|pfx|tgz)$/i.test(name), `Unexpected file: ${name}`);
          for (const name of ['package.json',pkg.main,pkg.dsh?.bundle?.patch].filter(Boolean)) assert(paths.has(name.replace(/^\.\//,'')), `Missing ${name}`);
          const archive = `${dir}/${pack.filename}`;
          const integrity = 'sha512-' + createHash('sha512').update(fs.readFileSync(archive)).digest('base64');
          assert.equal(pack.integrity,integrity);
          fs.renameSync(archive,`${dir}/plugin.tgz`);
          fs.appendFileSync(GITHUB_OUTPUT,`integrity=${integrity}\n`);
          NODE
      - uses: actions/upload-artifact@v4
        if: steps.source.outputs.commit != ''
        with:
          name: plugin-archive
          path: ${{ runner.temp }}/plugin.tgz
          if-no-files-found: error
  publish:
    needs: verify
    if: needs.verify.outputs.commit != '' && (github.event_name == 'workflow_dispatch' || (github.event_name == 'push' && github.ref_type == 'tag'))
    runs-on: ubuntu-latest
    environment: npm-production
    permissions:
      contents: write
      id-token: write
    steps:
      - uses: actions/setup-node@v4
        with:
          node-version: 24
      - uses: actions/download-artifact@v4
        with:
          name: plugin-archive
      - name: Publish or safely resume npm publication
        env:
          EXPECTED: ${{ needs.verify.outputs.integrity }}
        run: |
          set -euo pipefail
          version=${RELEASE_TAG#v}
          spec="$PACKAGE_NAME@$version"
          node -e 'const archive=require("fs").readFileSync("plugin.tgz"); if ("sha512-"+require("crypto").createHash("sha512").update(archive).digest("base64") !== process.env.EXPECTED) throw Error("Artifact mismatch")'
          tar -xOf plugin.tgz package/package.json | node -e '
            const pkg=JSON.parse(require("fs").readFileSync(0));
            if(pkg.private || pkg.name!==process.env.PACKAGE_NAME || "v"+pkg.version!==process.env.RELEASE_TAG ||
              Object.entries(pkg.publishConfig ?? {}).some(([key, value]) => /(^|:)registry$/i.test(key) && !/^https:\/\/registry\.npmjs\.org\/?$/.test(value)) ||
              pkg.publishConfig?.access==="restricted") process.exit(1)'
          lookup() {
            npm view "$spec" dist.integrity --json --registry="$REGISTRY" --prefer-online > integrity.json 2> lookup.log
          }
          missing() {
            grep -Eq '^(npm (ERR!|error) code )?E404[[:space:]]*$' lookup.log
          }
          verify_digest() {
            node -e 'if (JSON.parse(require("fs").readFileSync("integrity.json")) !== process.env.EXPECTED) throw Error("npm integrity mismatch")'
          }
          if lookup; then
            verify_digest
            echo 'Already published with matching integrity.'
          elif missing; then
            npm publish plugin.tgz --ignore-scripts --access public --provenance --registry="$REGISTRY"
          else
            cat lookup.log >&2
            exit 1
          fi
          retries=0
          until lookup; do
            if ! missing || (( retries >= 10 )); then
              cat lookup.log >&2
              echo "Cannot verify $spec after $retries retries. Check npm before resuming." >&2
              exit 1
            fi
            retries=$((retries + 1))
            echo "$spec E404. Retrying in 30s ($retries/10)."
            sleep 30
          done
          verify_digest
          echo "Verified npm integrity for $spec. Retries: $retries."
      - name: Create or repair GitHub Release
        env:
          GH_TOKEN: ${{ github.token }}
        run: |
          set -euo pipefail
          file="${PACKAGE_NAME#@}"
          file="${file//\//-}-${RELEASE_TAG#v}.tgz"
          mv plugin.tgz "$file"
          node -e 'const file=process.argv[1]; console.log(require("crypto").createHash("sha256").update(require("fs").readFileSync(file)).digest("hex")+"  "+file)' "$file" > SHA256SUMS.txt
          if gh release view "$RELEASE_TAG" --repo "$GITHUB_REPOSITORY" >/dev/null; then
            gh release upload "$RELEASE_TAG" "$file" SHA256SUMS.txt --clobber --repo "$GITHUB_REPOSITORY"
          else
            gh release create "$RELEASE_TAG" "$file" SHA256SUMS.txt --verify-tag --generate-notes --repo "$GITHUB_REPOSITORY"
          fi
