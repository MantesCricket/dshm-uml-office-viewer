window.__ModuleLoader__.load({
  id: '@dsh-local/view-15cfb922-8fa1-4392-9b95-93bbdcd95038',
  factory(require) {
    const React = require('react')
    const {createElement: h, useState, useRef, useEffect, useLayoutEffect} = React
    const ID = '@dsh-local/view-15cfb922-8fa1-4392-9b95-93bbdcd95038'
    const KIND = 'uml-office-15cfb922', ROOT = '/storage/Users/currentUser/DSH-Documents/'
    const en = {
      view:'Original layout', loading:'Rendering in UML…', waiting:'Opening PNG pages…', note:'Reading the saved file. The original stays unchanged.',
      failed:'Preview unavailable', retry:'Try again', use:'Open PNG pages', path:'Folder within DSH-Documents', folder:'Existing PNG folder',
      hint:'Enter a folder with page-001.png, page-002.png, …', invalid:'Choose a folder in DSH-Documents.', empty:'No numbered PNG pages found.',
      unavailable:'The host preview service is unavailable.', missing:'Open a DOCX, XLSX or PPTX file and choose Original layout.',
      outside:'Use a file in the authorized DSH-Documents workspace.', back:'Close preview', refresh:'Render again',
      sheets:'Worksheets', sheet:'Sheet', page:'Page', prev:'Previous', next:'Next', more:'Zoom in', less:'Zoom out', fit:'Fit to view',
      full:'Full screen', exit:'Exit full screen', thumbs:'Thumbnails', existing:'Existing PNGs · may be out of date',
      readError:'Cannot display page', loadingImage:'Loading page…', pages:'Pages', large:'Incomplete or excessive page list.',
      openError:'Could not open the preview tab.', choose:'Choose another folder', slide:'Slide', saved:'Saved file',
    }
    const zh = {
      view:'原版预览', loading:'正在用 UML 渲染…', waiting:'正在打开分页图…', note:'读取已保存的文件，不会改动原稿。',
      failed:'暂时无法预览', retry:'重试', use:'打开分页图', path:'DSH-Documents 下的目录', folder:'已有 PNG 目录',
      hint:'请输入包含 page-001.png、page-002.png 等分页图的目录。', invalid:'请选择 DSH-Documents 内的目录。', empty:'没有找到编号的 PNG 分页图。',
      unavailable:'宿主预览服务不可用。', missing:'请打开 DOCX、XLSX 或 PPTX 文件，再点「原版预览」。',
      outside:'请使用已授权的 DSH-Documents 工作区内的文件。', back:'关闭预览', refresh:'重新渲染',
      sheets:'工作表列表', sheet:'工作表', page:'第', prev:'上一页', next:'下一页', more:'放大', less:'缩小', fit:'适应窗口',
      full:'全屏', exit:'退出全屏', thumbs:'缩略图', existing:'已有 PNG · 可能不是最新版本',
      readError:'分页图加载失败', loadingImage:'正在加载页面…', pages:'页码', large:'分页图列表不完整或数量过多。',
      openError:'无法打开预览标签。', choose:'更换目录', slide:'幻灯片', saved:'已保存的文件',
    }
    const css = `
    .uml15{--paper:var(--dsw-alias-bg-layer-1);--bg:var(--dsw-alias-bg-base);--text:var(--dsw-alias-label-primary);--muted:var(--dsw-alias-label-secondary);--line:var(--dsw-alias-border-l1);--accent:var(--dsw-alias-brand-primary);--tint:color-mix(in srgb,var(--accent) 10%,var(--paper));color:var(--text);background:var(--paper);font:inherit;font-size:13px;line-height:1.45;display:flex;flex-direction:column;width:100%;height:100%;min-height:0;min-width:0;overflow:hidden;isolation:isolate}
    .uml15 *{box-sizing:border-box}.uml15 :is(button,input){font:inherit;color:inherit}.uml15 button,.uml15open{appearance:none;display:inline-flex;justify-content:center;align-items:center;gap:5px;border:0;background:transparent;cursor:pointer;border-radius:9px;min-width:40px;min-height:40px;padding:0 8px;touch-action:manipulation;white-space:nowrap;flex-shrink:0}
    .uml15open{font:inherit;font-size:12px;color:var(--dsw-alias-brand-primary);min-height:32px;padding:0 7px;background:color-mix(in srgb,currentColor 8%,transparent)}
    .uml15 button:is(:hover,:active,[aria-pressed=true],[aria-current=true]),.uml15 .selected{color:var(--accent);background:var(--tint)}.uml15 button:disabled{opacity:.3;cursor:default}.uml15 :focus-visible,.uml15open:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px}
    .uml15 .line{display:flex;align-items:center;gap:3px;padding:3px 7px;flex-shrink:0;overflow-x:auto;scrollbar-width:thin;border-bottom:1px solid var(--line);font-variant-numeric:tabular-nums}.uml15 .grow{min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.uml15 .bar{justify-content:safe center;padding-block:4px;padding-bottom:max(4px,env(safe-area-inset-bottom));border-top:1px solid var(--line);border-bottom:0}.uml15 .bar button{padding:0 5px}.uml15 .count{font-size:12px;min-width:46px;white-space:nowrap;text-align:center}.uml15 .tabs button{padding:0 14px;max-width:230px}.uml15 .tabs button span{overflow:hidden;text-overflow:ellipsis}.uml15 .tabs [aria-current=true]{font-weight:600;box-shadow:inset 0 -2px var(--accent)}
    .uml15 .stage{position:relative;flex:1;min-height:0;min-width:0;overflow:auto;background:var(--bg);overscroll-behavior:contain;touch-action:pan-x pan-y;scrollbar-width:thin}.uml15 .strip{display:flex;flex-direction:column;align-items:center;gap:16px;min-width:100%;min-height:100%;width:max-content;padding:12px;justify-content:safe center}.uml15 .pic{position:relative;display:flex;flex-shrink:0;align-items:center;justify-content:center;overflow:hidden;background:var(--paper);box-shadow:0 1px 5px var(--line),0 0 0 1px var(--line);border-radius:3px}.uml15 .pic img{display:block;width:100%;height:auto;max-width:none;user-select:none;-webkit-user-drag:none}.uml15 .small img{width:100%;height:100%;object-fit:contain}.uml15 .small{width:82px;height:53px;box-shadow:none;background:var(--bg)}.uml15 .thumbs{gap:7px;padding:8px;flex-shrink:0;border-top:1px solid var(--line)}.uml15 .thumbs button{padding:4px;flex-direction:column;font-size:11px;gap:2px}.uml15 .thumbs [aria-current=true]{box-shadow:inset 0 0 0 1.5px var(--accent)}
    .uml15 .info{color:var(--muted);font-size:12px}.uml15 .error{color:var(--dsw-alias-state-error-primary);white-space:pre-wrap;overflow-wrap:anywhere;max-height:120px;overflow:auto}.uml15 .center{display:flex;flex:1;min-height:0;overflow:auto;padding:20px;align-items:safe center;justify-content:center}.uml15 .stack{max-width:360px;width:100%;display:flex;flex-direction:column;gap:10px}.uml15 .stack h3{margin:0;font:inherit;font-weight:600;font-size:16px}.uml15 .stack input{width:100%;border-radius:9px;background:var(--bg);border:1px solid var(--line);padding:10px;font-size:15px}.uml15 .stack button{background:var(--tint);color:var(--accent);padding-inline:14px}.uml15 .stack form{display:grid;gap:8px;border-top:1px solid var(--line);margin-top:8px;padding-top:16px}.uml15 progress{width:100%;height:5px;accent-color:var(--accent)}.uml15 .banner{padding:5px 12px;font-size:12px;overflow-wrap:anywhere;background:var(--tint);display:flex;align-items:center;justify-content:space-between;gap:5px}.uml15 .banner button{color:var(--accent);min-height:32px}.uml15 .pic .error{padding:4px;text-align:center;font-size:12px;max-height:100%}.uml15 dialog{position:fixed;inset:0;margin:0;padding:env(safe-area-inset-top) env(safe-area-inset-right) 0 env(safe-area-inset-left);width:100%;max-width:none;height:100%;max-height:none;border:0;background:var(--paper);color:inherit}.uml15 dialog::backdrop{background:var(--bg)}.uml15 .frame{min-height:0;min-width:0;display:flex;flex-direction:column;flex:1;height:100%}
    @media(pointer:coarse){.uml15 button{min-height:44px}.uml15open{min-height:36px}}`

    const paths = {view:'M3 5h18v14H3z M7 9h10M7 13h6', more:'M5 12h14M12 5v14', less:'M5 12h14',
      prev:'m15 6-6 6 6 6', next:'m9 6 6 6-6 6', back:'m6 6 12 12M6 18 18 6',
      full:'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5', exit:'M9 4v5H4m11-5v5h5M9 20v-5H4m11 5v-5h5',
      refresh:'M20 5v6h-6m6 0a8 8 0 1 0-2 7', thumbs:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z'}
    const icon = key => h('svg',{width:18,height:18,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.7,strokeLinejoin:'round',strokeLinecap:'round','aria-hidden':true},h('path',{d:paths[key]}))
    const clamp = (n,low,high) => Math.min(high,Math.max(low,n))
    function safe(path) {
      return typeof path === 'string' && path.startsWith(ROOT) && !/[\x00-\x1f\\]/.test(path) && !path.slice(ROOT.length).split('/').some(s=>!s || s==='.' || s==='..')
    }
    async function request(data,signal) {
      const res = await fetch('/uml-office-15cfb922/preview',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-UML-View':'1'},body:JSON.stringify(data),signal,keepalive:!!data.lease})
      if (!res.headers.get('content-type')?.includes('application/json')) {
        const error=Error('HTTP '+res.status)
        error.missingRoute=[404,405,503].includes(res.status)
        throw error
      }
      const result = await res.json()
      if (!res.ok || result.error) throw Error(result.error || 'HTTP '+res.status)
      return result
    }
    // Keep an independent read-only path if the render bridge is not mounted.
    async function existing(files,sessionId,folder,signal,t) {
      const {entries,truncated} = await files.list(sessionId,folder,signal)
      const pages = entries.filter(e=>e.type==='file' && /^page-\d{1,6}\.png$/i.test(e.name)).map(e=>({file:folder+'/'+e.name,number:parseInt(e.name.slice(5),10)})).sort((a,b)=>a.number-b.number)
      if (truncated || pages.length>500) throw Error(t('large'))
      if (!pages.length) throw Error(t('empty'))
      return {pages}
    }

    function Picture({page,width,small,files,sessionId,t,label}) {
      const ref=useRef(null)
      const [inView,show]=useState(false), [url,setUrl]=useState(''), [error,fail]=useState(''), [attempt,retry]=useState(0)
      const [ratio,setRatio]=useState(page.width && page.height ? page.width/page.height : undefined)
      useEffect(()=>{
        if (typeof IntersectionObserver==='undefined') {show(true);return}
        const io=new IntersectionObserver(([entry])=>show(entry.isIntersecting),{rootMargin:'220px'})
        io.observe(ref.current)
        return ()=>io.disconnect()
      },[])
      useEffect(()=>{
        if (!inView) return
        const controller=new AbortController()
        let link
        fail('')
        files.readBytes(sessionId,page.file,{},controller.signal).then(({data,eof,absolutePath})=>{
          if (controller.signal.aborted) return
          if (!safe(absolutePath) || absolutePath!==page.file || !eof || data.length<24 || data[0]!==137 || data[1]!==80 || data[2]!==78 || data[3]!==71) throw Error(t('readError'))
          const header=new DataView(data.buffer,data.byteOffset,24)
          const w=header.getUint32(16),height=header.getUint32(20)
          if (!w || !height || w*height>16000000)throw Error(t('readError'))
          setRatio(w/height)
          link=URL.createObjectURL(new Blob([data],{type:'image/png'}))
          setUrl(link)
        }).catch(e=>{if(!controller.signal.aborted) fail(e.message || t('readError'))})
        return ()=>{controller.abort();if(link)URL.revokeObjectURL(link);setUrl('')}
      },[inView,attempt,page.file,sessionId,files])
      return h('div',{ref,className:'pic'+(small?' small':''),style:small?{}:{width,aspectRatio:ratio,minHeight:ratio?0:80}},
        error ? small?'!':h('div',{className:'error',role:'alert'},error,h('button',{onClick:()=>retry(n=>n+1)},t('retry'))):
        url?h('img',{src:url,alt:label,draggable:false,decoding:'async',onError:()=>fail(t('readError'))}):h('span',{className:'info'},small?'…':t('loadingImage')))
    }

    function Reader({pages,source,t,files,sessionId,visible,folder,choose,refresh,close}) {
      const word=/\.docx$/i.test(source), excel=/\.xlsx$/i.test(source), slides=!word&&!excel
      const [index,setIndex]=useState(0),[zoom,setZoom]=useState(100),[thumbs,setThumbs]=useState(false),[full,setFull]=useState(false)
      const [box,setBox]=useState([320,480])
      const stage=useRef(null),strip=useRef(null),dialog=useRef(null),swipe=useRef(null),target=useRef(0)
      const current=pages[index]
      const label=p=>excel?(p.sheet || t('sheet')+' '+p.number):(t(slides?'slide':'page')+' '+p.number)
      const go=i=>{
        const n=clamp(i,0,pages.length-1)
        setIndex(n);target.current=n
        if (stage.current) {
          stage.current.scrollTop=word?(strip.current.children[n]?.offsetTop || 12)-12:0
          stage.current.scrollLeft=0
        }
      }
      const button=(key,click,extra={},child=icon(key))=>h('button',{type:'button',title:t(key),'aria-label':t(key),onClick:click,...extra},child)
      useLayoutEffect(()=>{
        if (!visible && full) {setFull(false);return}
        const d=dialog.current
        if (full && !d.open) d.showModal()
        const pane=stage.current
        const update=()=>{if(pane.clientWidth>0)setBox([pane.clientWidth,pane.clientHeight])}
        update()
        const observer=new ResizeObserver(update); observer.observe(pane)
        return ()=>{observer.disconnect();if(d?.open)d.close()}
      },[full,visible])
      useLayoutEffect(()=>{
        if (word && visible) go(target.current)
      },[full,box[0],zoom,visible])
      useLayoutEffect(()=>{
        for(const row of stage.current?.parentElement?.querySelectorAll('.tabs,.thumbs') || []) {
          const el=row.children[index]
          if(el)row.scrollLeft+=el.getBoundingClientRect().left-row.getBoundingClientRect().left-(row.clientWidth-el.offsetWidth)/2
        }
      },[index,thumbs,full])
      const onScroll=()=>{
        if(!word)return
        const pane=stage.current
        const y=pane.scrollTop+pane.clientHeight*.42
        const children=strip.current.children
        let i=0
        while(i+1<pages.length && children[i+1].offsetTop<=y)i++
        if(pane.scrollTop+pane.clientHeight>=pane.scrollHeight-2 && pane.scrollTop>0)i=pages.length-1
        target.current=i;setIndex(i)
      }
      const onTouchStart=e=>{
        const [a,b]=e.touches
        swipe.current=b?{distance:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY),zoom}:{x:a.clientX,y:a.clientY}
      }
      const onTouchMove=e=>{
        const [a,b]=e.touches,s=swipe.current
        if(s?.distance && b)setZoom(clamp(Math.round(s.zoom*Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)/s.distance),50,400))
      }
      const onTouchEnd=e=>{
        const s=swipe.current;swipe.current=null
        if(!slides || !s || s.distance || zoom>100 || e.touches.length)return
        const a=e.changedTouches[0],dx=a.clientX-s.x,dy=a.clientY-s.y
        if(Math.abs(dx)>45 && Math.abs(dx)>1.5*Math.abs(dy))go(index+(dx<0?1:-1))
      }
      const fitWidth=p=>Math.max(1,Math.min(box[0]-24,slides && p.height?(box[1]-24)*p.width/p.height:Infinity))*zoom/100
      const picture=(p,small)=>h(Picture,{key:p.file,small,page:p,label:label(p),width:fitWidth(p),files,sessionId,t})
      const frame=h('div',{className:'frame',onKeyDown:e=>{
        if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();e.stopPropagation();go(index+(e.key==='ArrowRight'?1:-1))}
      }},
        h('div',{className:'line'},h('strong',{className:'grow',title:source},source.split('/').pop()),
          button('refresh',refresh),button(full?'exit':'full',()=>setFull(!full)),button('back',close)),
        folder && h('div',{className:'banner',title:folder},h('span',null,t('existing')),h('button',{onClick:choose},t('choose'))),
        excel && h('div',{className:'line tabs',role:'group','aria-label':t('sheets')},pages.map((p,i)=>h('button',{key:p.file,'aria-current':index===i,onClick:()=>go(i),title:label(p)},h('span',null,label(p))))),
        h('div',{className:'stage',ref:stage,tabIndex:0,onScroll,onTouchStart,onTouchMove,onTouchEnd,onTouchCancel:()=>{swipe.current=null}},
          h('div',{className:'strip',ref:strip},(word?pages:[current]).map(p=>picture(p,false)))),
        thumbs && h('div',{className:'line thumbs',role:'group','aria-label':t('thumbs')},pages.map((p,i)=>h('button',{key:p.file,onClick:()=>go(i),'aria-label':label(p),'aria-current':index===i},picture(p,true),p.number))),
        h('div',{className:'line bar'},button('thumbs',()=>setThumbs(!thumbs),{'aria-pressed':thumbs}),
          button('prev',()=>go(index-1),{disabled:index===0}),h('span',{className:'count','aria-label':t('pages'),'aria-live':'polite'},`${index+1} / ${pages.length}`),button('next',()=>go(index+1),{disabled:index===pages.length-1}),
          button('less',()=>setZoom(Math.max(50,zoom-25)),{disabled:zoom<=50}),button('fit',()=>setZoom(100),{},`${zoom}%`),button('more',()=>setZoom(Math.min(400,zoom+25)),{disabled:zoom>=400})))
      return full?h('dialog',{ref:dialog,'aria-label':t('view'),onCancel:e=>{e.preventDefault();setFull(false)}},frame):frame
    }

    function Preview({files,t,source,sessionId,visible,close}) {
      const [state,set]=useState({}),[attempt,retry]=useState(0),[folder,open]=useState(''),[editing,edit]=useState(false)
      const [value,change]=useState(()=>{
        const path=source.slice(ROOT.length)
        return /\/exports\/[^/]+\.pptx$/i.test(path)?path.replace(/\/exports\/[^/]+$/,'/preview'):path.replace(/\.[^.]+$/,'-render')
      })
      useEffect(()=>{
        const ctl=new AbortController(), signal=ctl.signal
        let lease
        const release=()=>{if(lease){void request({sessionId,lease}).catch(()=>{});lease=null}}
        set({})
        if(editing)return
        async function run(){
          if(!safe(source))throw Error(t('outside'))
          if(folder && !safe(folder))throw Error(t('invalid'))
          let result
          try{ result=await request({sessionId,source,folder:folder||undefined},signal) }
          catch(e){
            if(!folder || signal.aborted || !e.missingRoute)throw e
            result=await existing(files,sessionId,folder,signal,t)
          }
          lease=result.lease
          if(signal.aborted){release();return}
          if(!result.pages?.length || !result.pages.every(p=>safe(p.file) && /\/page-\d+\.png$/i.test(p.file)))throw Error(t('empty'))
          set({pages:result.pages})
        }
        run().catch(e=>{if(!signal.aborted)set({error:e.message||t('unavailable')})})
        window.addEventListener('pagehide',release)
        return ()=>{window.removeEventListener('pagehide',release);ctl.abort();release()}
      },[attempt,folder,editing,sessionId,source])
      const refresh=()=>{edit(false);open('');retry(n=>n+1)}
      const failure=state.error || editing
      return h('section',{className:'uml15','aria-label':t('view')},h('style',null,css),
        state.pages && !editing?h(Reader,{pages:state.pages,files,source,sessionId,t,folder,visible,choose:()=>edit(true),refresh,close}):
        h(React.Fragment,null,h('div',{className:'line'},h('strong',{className:'grow'},source.split('/').pop()),h('button',{title:t('back'),'aria-label':t('back'),onClick:close},icon('back'))),
          h('div',{className:'center'},failure?h('div',{className:'stack'},
            h('h3',null,t(editing?'folder':'failed')),
            state.error && h('div',{className:'error',role:'alert'},state.error),
            safe(source) && h(React.Fragment,null,h('button',{onClick:refresh},icon('refresh'),t(folder||editing?'refresh':'retry')),
              h('form',{onSubmit:e=>{e.preventDefault();const p=value.trim().replace(/\/+$/,'');open(p.startsWith('/')?p:ROOT+p);edit(false);retry(n=>n+1)}},
                h('label',null,t('folder'),h('input',{value,required:true,placeholder:t('path'),autoCapitalize:'none',spellCheck:false,onChange:e=>change(e.target.value)})),
                h('div',{className:'info'},t('hint')),h('button',{type:'submit'},t('use'))))):
            h('div',{className:'stack',role:'status'},h('h3',null,t(folder?'waiting':'loading')),h('progress',{'aria-label':t('loading')}),h('span',{className:'info'},t('note')),
              !folder && h('button',{onClick:()=>edit(true)},t('use'))))))
    }
    return {
      inject:['slots','sidebarRight','sidebarRightTabs','locale','remote','remote.workspaceFiles'],
      apply(ctx){
        const sidebar=ctx.sidebarRight,files=ctx.remote.workspaceFiles
        ctx.effect(()=>ctx.locale.register(KIND,{en,zh}))
        const t=ctx.locale.bind(KIND)
        ctx.effect(()=>ctx.sidebarRightTabs.register({id:ID,kind:KIND,keepMounted:true,title:()=>t('view')}))
        function Action({absolutePath,sessionId,t}) {
          const [failed,fail]=useState(false)
          if(!/\.(docx|xlsx|pptx)$/i.test(absolutePath || ''))return null
          return h(React.Fragment,null,h('style',null,css),h('button',{type:'button',className:'uml15open',title:t('view'),onClick:()=>{
            try{if(sidebar.mounted.getSnapshot()===sessionId)sidebar.openContent(KIND,{source:absolutePath},{key:'current'})}
            catch{fail(true)}
          }},icon('view'),t('view')),failed && h('span',{role:'alert'},t('openError')))
        }
        function Body({useTabInfo,t,sessionId}) {
          const {tab}=useTabInfo(), source=tab.navigation.params?.source
          if(typeof source!=='string')return h('div',{role:'status'},t('missing'))
          return h(Preview,{key:source+':'+tab.navigation.revision,source,t,sessionId,visible:tab.visible,files,close:()=>tab.actions.close()})
        }
        const action='sidebar.right.tab.document.actions',body='sidebar.right.pane.tab'
        ctx.effect(()=>ctx.slots.inject(body,()=>ctx.slots.register({name:body,key:ID,locale:KIND},Body)))
        ctx.effect(()=>ctx.slots.inject(action,()=>ctx.slots.register({name:action,id:ID,order:-5,locale:KIND},Action)))
        ctx.effect(()=>()=>{
          for(const tab of sidebar.openTabs.getSnapshot())if(tab.kind===KIND)sidebar.closeIn(tab.sessionId,tab.tabId)
        })
      },
    }
  },
})
