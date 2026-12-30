"""Install a reviewed, pinned copy under the shared Git directory on this Mac."""
import hashlib,os,shlex,subprocess as sp,sys
from pathlib import Path
import assets


def main():
    source=Path(__file__).resolve().parent
    repo=source.parents[1]
    os.chdir(repo)
    git=assets.git
    require=assets.require
    remote=git('remote','get-url','origin').decode().strip().removesuffix('.git')
    require(remote in {base+name for base in ('https://github.com/ahimanikya/','git@github.com:ahimanikya/')
                       for name in ('project-odisha','utkal-project')},'Project Odisha only')
    base=Path(os.fsdecode(git('rev-parse','--git-common-dir').strip())).resolve()
    hook=base/'hooks'/'pre-commit'
    attrs=base/'info'/'attributes'
    for key in ('core.hooksPath','filter.pod-source.clean','filter.pod-source.smudge','filter.pod-source.required'):
        require(sp.run(['git','config','--get',key],stdout=sp.DEVNULL).returncode==1,'Existing setting: '+key)
    for p in (attrs,hook):
        require(p.parent.is_dir() and not p.parent.is_symlink() and not os.path.lexists(p),'Existing or unsafe path: '+str(p))
    cli=Path(os.environ['WRANGLER_BIN'])
    require(cli.is_absolute() and os.access(cli,os.X_OK),'Choose installed Wrangler')
    commit=git('rev-parse','HEAD').decode().strip()
    target=base/('pod-source-'+commit[:12])
    for name in ('assets.py','existing-blobs.txt','install.py'):
        require((source/name).read_bytes()==git('show','HEAD:tools/source_store/'+name),'Uncommitted installer input')
    sys.path.insert(0,str(Path.home()/'.codex/skills/project-odisha-storage-copies/scripts'))
    from cow_copy import copy2
    target.mkdir(mode=0o700)
    for name in ('assets.py','existing-blobs.txt'):
        copy2(source/name,target/name)
        require((source/name).read_bytes()==(target/name).read_bytes(),'Tool verification failed')
    (target/'wrangler-path').write_text(str(cli)+'\n')
    command=shlex.join([sys.executable,'-I',str(target/'assets.py')])
    for action in ('clean','smudge'):
        git('config','--local','filter.pod-source.'+action,command+' '+action+' %f')
    git('config','--local','filter.pod-source.required','true')
    with attrs.open('x') as out:
        out.write('# Project Odisha source filters, local to this Git clone.\n')
        for ext in sorted(assets.EXT):
            pattern=''.join('['+c+c.upper()+']' if c.isalpha() else c for c in ext)
            out.write('*.'+pattern+' filter=pod-source\n')
    with hook.open('x') as out:
        out.write('#!/bin/sh\nexec '+command+' staged\n')
    hook.chmod(0o700)
    print('Installed trusted filters',target)
    print('Asset helper SHA-256',hashlib.sha256((target/'assets.py').read_bytes()).hexdigest())


if __name__=='__main__':
    main()
