import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFile } from 'node:fs/promises'
import { runInNewContext } from 'node:vm'
import { roots, documentRoot, canUseRoot, warmRoot } from './roots.js'

const [dsh,docs]=roots
test('only canonical office paths below the two separate roots',()=>{
  for (const root of roots) {
    assert.equal(documentRoot(`${root}/几分之几.pptx`),root)
    assert.equal(documentRoot(`${root}/in/it's a test.DOCX`),root)
    for (const suffix of ['2/a.docx','-old/a.docx','/../DSH/a.docx','//a.docx','/x/./a.pptx','/a\\b.docx','/a\nb.docx','/a.xlsx','/a.pptx.exe'])
      assert.equal(documentRoot(root+suffix),undefined)
  }
  for(const path of [null,{},'DSH/a.pptx','/tmp/a.pptx'])assert.equal(documentRoot(path),undefined)
})

test('DSH is not a permission prefix for DSH-Documents or vice versa',()=>{
  for (const root of roots) {
    const policy={mode:'workspace-write',workspaceRoot:root}
    const other=root===dsh?docs:dsh
    assert.equal(canUseRoot(policy,root),true)
    assert.equal(canUseRoot(policy,other),false)
    assert.equal(canUseRoot({...policy,additionalWritableRoots:[other]},other),true)
    assert.equal(canUseRoot({...policy,mode:'read-only'},root),false)
    assert.equal(canUseRoot({...policy,workspaceRoot:root+'/sub'},root),false)
  }
  assert.equal(canUseRoot({mode:'danger-full-access'},'/tmp'),false)
})

test('delivery prewarm does not cross a recent shell root or agent',()=>{
  const shell={id:'a',root:dsh,time:123}
  assert.equal(warmRoot('a',shell,docs,124),dsh)
  assert.equal(warmRoot('b',shell,docs,124),undefined)
  assert.equal(warmRoot('a',shell,docs,300124),docs)
  assert.equal(warmRoot('a',undefined,'/tmp'),undefined)
})

test('packaged client accepts both roots but rejects similarly named siblings',async()=>{
  const code=await readFile(new URL('./client.js',import.meta.url),'utf8')
  let factory,Body,effect,called=0
  const pdf={options:{key:'@deepseek-ai/dsh-client-ui-sidebar-documentpreview/office'},component(){},store:{},inject:{},locale:{}}
  const noop=()=>{}
  const context={window:{__ModuleLoader__:{load:m=>{factory=m.factory}}},AbortController,AbortSignal,setTimeout,clearTimeout,
    fetch:async()=>{called++;throw Error('offline test')}}
  runInNewContext(code,context)
  factory(()=>({createElement:noop,useState:()=>[null,noop],useEffect:fn=>{effect=fn}})).apply({
    effect:fn=>fn(),locale:{register:noop,bind:()=>x=>x},slots:{inject:(_,fn)=>fn(),entriesOfSlot:()=>[pdf],register:(_,fn)=>{Body=fn}},documentPreviews:{register:noop}
  })
  for(const path of [dsh,docs,dsh+'-old']){
    Body({useResource:()=>({value:{absolutePath:path+'/a.pptx'}}),content:{kind:'renderer',failed:noop},useTabInfo:()=>({tab:{signal:new AbortController().signal}})})
    const clean=effect();await new Promise(resolve=>setImmediate(resolve));clean()
  }
  assert.equal(called,2)
})
