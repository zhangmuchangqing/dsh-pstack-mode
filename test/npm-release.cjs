// Exercise generated Actions blocks offline. Only npm pack runs the real npm CLI.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const setup = path.resolve(__dirname, '../skills/pstack-runbook/npm-release/setup.mjs');
const temp = fs.realpathSync(require('node:os').tmpdir());
const root = fs.mkdtempSync(path.join(temp,'pstack npm-'));
const project = path.join(root,'plugin');
const workflow = path.join(project,'.github/workflows/publish.yml');
const env = {...process.env, npm_config_offline:'true', npm_config_cache:path.join(root,'cache'), npm_config_registry:'https://registry.invalid/'};
function run(cmd,args,expected=0,cwd=project,vars={}) {
  const p = spawnSync(cmd,args,{cwd,env:{...env,...vars},encoding:'utf8',timeout:20000});
  if (p.error) throw p.error;
  assert.equal(p.status,expected,`${cmd}: ${p.stdout} ${p.stderr}`);
  return p.stdout;
}
function generate(write,expected=0) {
  return run(process.execPath,[setup,project,...(write?['--write']:[])],expected);
}
function manifest(name,extra={}) {
  fs.writeFileSync(path.join(project,'package.json'),JSON.stringify({name,version:'2.3.4',main:'index.js',files:['index.js'],scripts:{test:'node index.js'},...extra}));
}
function block(yaml,step) {
  const parts=yaml.split(`      - name: ${step}\n`);
  assert.equal(parts.length,2);
  return parts[1].split('\n      - ')[0].split('        run: |\n')[1].replace(/^          /gm,'');
}
try {
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project,'index.js'),'module.exports = 1;\n');
  manifest('local-only',{private:true}); generate(true,1);
  manifest('other',{workspaces:['packages/*']}); generate(true,1);
  manifest('other',{publishConfig:{registry:'https://registry.invalid/'}}); generate(true,1);
  manifest('@demo/other-plugin',{publishConfig:{'@demo:registry':'https://registry.invalid/'}}); generate(true,1);
  assert(!fs.existsSync(path.dirname(workflow)));
  for (const name of ['demo-widget','@demo/other-plugin']) {
    manifest(name, name.startsWith('@') ? {} : {files:undefined});
    const preview=generate(false);
    assert(!fs.existsSync(workflow));
    generate(true);
    const yaml=fs.readFileSync(workflow,'utf8');
    assert.equal(preview.trim(),yaml.trim());
    assert(yaml.includes(`PACKAGE_NAME: '${name}'`));
    assert(!yaml.includes('dsh-api-detect') && !yaml.includes('__NPM_PACKAGE__'));
    generate(true,1);
    assert.equal(fs.readFileSync(workflow,'utf8'),yaml);
    const scratch=fs.mkdtempSync(path.join(root,'artifact-'));
    const vars={PACKAGE_NAME:name,RELEASE_TAG:'v2.3.4',RELEASE_COMMIT:'test',REGISTRY:'https://registry.invalid/',GITHUB_REPOSITORY:'example/repo'};
    const pack=block(yaml,'Pack once and check contents');
    const publish=block(yaml,'Publish or safely resume npm publication');
    const release=block(yaml,'Create or repair GitHub Release');
    run('bash',['-n','-c',block(yaml,'Verify release tag and source')]);
    run('bash',['-c',`export RUNNER_TEMP="$(cd ../${path.basename(scratch)} && pwd -P)"\nexport GITHUB_OUTPUT="$RUNNER_TEMP/out"\n${pack}`],0,project,vars);
    assert(!fs.existsSync(path.join(project,'.github/.npmignore')));
    const info=JSON.parse(fs.readFileSync(path.join(scratch,'info.json'),'utf8'))[0];
    assert.deepEqual(info.files.map(entry=>entry.path).sort(), ['index.js','package.json']);
    const bytes=fs.readFileSync(path.join(scratch,'plugin.tgz'));
    vars.EXPECTED='sha512-'+createHash('sha512').update(bytes).digest('base64');
    assert.equal(fs.readFileSync(path.join(scratch,'out'),'utf8').trim(),`integrity=${vars.EXPECTED}`);
    const fake=`
      views=0 waits=0
      function sleep() { [[ $1 == 30 && $waits -lt 10 ]] || exit 8; waits=$((waits+1)); echo wait; }
      function npm() {
        if [[ $1 == publish ]]; then
          [[ $2 == plugin.tgz && $* == *--provenance* ]] || exit 8
          echo upload
          [[ $CASE != rejected ]]; return
        fi
        [[ $1 == view && $2 == "$PACKAGE_NAME@2.3.4" ]] || exit 8
        views=$((views+1))
        if [[ $CASE == forbidden && $views -gt 1 ]]; then echo 'npm error code E403' >&2; return 1; fi
        if [[ $CASE == offline ]]; then echo EAI_AGAIN >&2; return 1; fi
        if [[ $CASE == conflict || ($CASE == changed && $views -gt 1) ]]; then echo '"other"'; return; fi
        if [[ ($views -eq 1 && $CASE != resume) || $CASE == timeout || ($CASE == delayed && $waits -lt 2) || ($CASE == last && $waits -lt 10) ]]; then echo 'npm error code E404' >&2; return 1; fi
        echo "\\\"$EXPECTED\\\""
      }
    `;
    for(const [scenario,status,uploads,waits] of [ ['new',0,1,0],['resume',0,0,0],['delayed',0,1,2],['last',0,1,10],['timeout',1,1,10],['offline',1,0,0],['forbidden',1,1,0],['changed',1,1,0],['conflict',1,0,0],['rejected',1,1,0] ]) {
      const log=run('bash',['-c',fake+publish],status,scratch,{...vars,CASE:scenario});
      assert.equal(log.match(/^upload$/gm)?.length||0,uploads,scenario);
      assert.equal(log.match(/^wait$/gm)?.length||0,waits,scenario);
      assert.equal(log.includes(`Verified npm integrity for ${name}@2.3.4. Retries: ${waits}.`),status===0,scenario);
    }
    const filename=name.replace(/^@/,'').replace('/','-')+'-2.3.4.tgz';
    const log=run('bash',['-c',`function gh() { if [[ $2 == view ]]; then return 1; fi; echo "$*"; }\n${release}`],0,scratch,vars);
    assert(log.includes(`release create v2.3.4 ${filename} SHA256SUMS.txt --verify-tag`));
    assert(fs.readFileSync(path.join(scratch,filename)).equals(bytes));
    assert.equal(fs.readFileSync(path.join(scratch,'SHA256SUMS.txt'),'utf8').trim(),createHash('sha256').update(bytes).digest('hex')+'  '+filename);
    if (name.startsWith('@')) {
      manifest(name,{publishConfig:{'@demo:registry':'https://registry.invalid/'}});
      run('bash',['-c',`export RUNNER_TEMP="$(cd ../${path.basename(scratch)} && pwd -P)"\nexport GITHUB_OUTPUT="$RUNNER_TEMP/out"\n${pack}`],0,project,vars);
      const changed = fs.readFileSync(path.join(scratch,'plugin.tgz'));
      const expected = 'sha512-'+createHash('sha512').update(changed).digest('base64');
      run('bash',['-c','function npm() { exit 9; }\n'+publish],1,scratch,{...vars,EXPECTED:expected});
      console.log('PASS scoped registry override rejected before npm lookup');
    }
    fs.renameSync(workflow,path.join(scratch,'generated.yml'));
    console.log(`PASS ${name}: preview, no overwrite, pack, 10 publication cases, release checksum`);
  }
  fs.writeFileSync(path.join(path.dirname(workflow),'other.yaml'),'run: npm publish\n');
  generate(true,1);
  assert(!fs.existsSync(workflow));
  console.log('PASS private, workspace, custom registry and existing publisher preserved');
} finally {
  assert.equal(fs.realpathSync(root),root);
  assert.equal(path.dirname(root),temp);
  assert(/^pstack npm-[a-zA-Z0-9]{6}$/.test(path.basename(root)));
  fs.rmSync(root,{recursive:true,maxRetries:3});
}
