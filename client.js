window.__ModuleLoader__.load({
  id: '@dsh-local/view-15cfb922-8fa1-4392-9b95-93bbdcd95038',
  factory(require) {
    const {createElement: h, useEffect, useState} = require('react')
    const doc = 'sidebar.right.tab.document'
    const key = 'uml-office-15cfb922/pdf'
    const office = '@deepseek-ai/dsh-client-ui-sidebar-documentpreview/office'
    const ns = 'umlOffice15cfb922'
    const roots = ['/storage/Users/currentUser/DSH/','/storage/Users/currentUser/DSH-Documents/']
    const labels = {
      zh:{title:'原版预览 · UML',busy:'正在转换文档…',retry:'重试',outside:'请选择 DSH 或 DSH-Documents 中的文档，或切换「打开方式」。',bad:'未收到有效的 PDF。',failed:'转换失败，可重试或切换「打开方式」。'},
      en:{title:'Original layout · UML',busy:'Converting document…',retry:'Retry',outside:'Choose a document in DSH or DSH-Documents, or use Open with.',bad:'Invalid PDF response.',failed:'Conversion failed. Retry or use Open with.'}
    }
    async function convert(source,sessionId,signal,t) {
      if (!roots.some(root=>source.startsWith(root))) throw Error(t('outside'))
      const response=await fetch('/uml-office-15cfb922/pdf',{
        method:'POST',credentials:'same-origin',signal,redirect:'error',
        headers:{'X-UML-View':'2','Content-Type':'application/json'},
        body:JSON.stringify({sessionId,source})
      })
      const mime=response.headers.get('content-type')||''
      if(!response.ok || !mime.startsWith('application/pdf')) {
        const detail=mime.includes('application/json') ? (await response.json()).error : null
        throw Error(detail || `${t('failed')} (HTTP ${response.status})`)
      }
      const data=new Uint8Array(await response.arrayBuffer())
      if(data.length<8 || String.fromCharCode(...data.subarray(0,5))!=='%PDF-')throw Error(t('bad'))
      return {data,version:decodeURIComponent(response.headers.get('x-uml-version')||'')}
    }
    return {
      inject:['slots','documentPreviews','locale'],
      apply(ctx) {
        ctx.effect(()=>ctx.locale.register(ns,labels))
        const t=ctx.locale.bind(ns)
        ctx.effect(()=>ctx.slots.inject(doc,()=>{
          // Reuse DSH's own component, zoom actions, translation namespace and tab state.
          // Never mutate its registration or the global OfficeKit service.
          const pdf=ctx.slots.entriesOfSlot(doc+'.office.pdf').find(e=>e.options.key===office)
            || ctx.slots.entriesOfSlot(doc).find(e=>e.options.key===office.replace(/office$/,'pdf'))
          if(!pdf?.component || !pdf.inject || !pdf.store || !pdf.locale)return ()=>{}
          function Body(props) {
            const resource=props.useResource(props.resourceAddress).value
            const source=resource?.absolutePath
            const {content,sessionId}=props
            const {tab}=props.useTabInfo()
            const [state,set]=useState(null)
            const revision=content.revision
            useEffect(()=>{
              if (!source || content.kind!=='renderer' || tab.signal.aborted)return
              const ctl=new AbortController()
              const signal=AbortSignal.any([ctl.signal,tab.signal])
              const timer=setTimeout(()=>{if(!signal.aborted){ctl.abort();set({source,revision,error:t('failed')});content.failed()}},270000)
              convert(source,sessionId,signal,t).then(({data,version})=>{
                if(signal.aborted)return
                set({source,revision,data})
                content.loaded(version || resource.version)
              },err=>{
                if(signal.aborted)return
                set({source,revision,error:err.message||t('failed')})
                content.failed()
              }).finally(()=>clearTimeout(timer))
              return ()=>{clearTimeout(timer);ctl.abort()}
            },[source,sessionId,revision,tab.signal])
            const current=state?.source===source && state?.revision===revision ? state : null
            if(current?.data)return h(pdf.component,{...props,key:revision,content:{kind:'bytes',data:current.data}})
            const error=current?.error
            return h('div',{role:error?'alert':'status',style:{height:'100%',display:'grid',placeContent:'center',justifyItems:'center',gap:12,padding:20,textAlign:'center',overflowWrap:'anywhere',color:'var(--dsw-alias-label-secondary)'}},
              error || t('busy'),error ? h('button',{type:'button',onClick:content.reload,style:{font:'inherit',color:'var(--dsw-alias-brand-primary)',padding:'8px 16px',background:'transparent',border:'1px solid var(--dsw-alias-border-l1)',borderRadius:8}},t('retry')) : h('progress',{'aria-label':t('busy')}))
          }
          const remove=ctx.slots.register({name:doc,key,store:pdf.store,inject:pdf.inject,locale:pdf.locale},Body)
          const extensions=['docx','pptx']
          const unregister=ctx.documentPreviews.register({id:key,extensions,binaryExtensions:extensions,priority:'extension',title:()=>t('title'),loading:'renderer',wrap:false})
          return ()=>{unregister();remove()}
        }))
      }
    }
  }
})
