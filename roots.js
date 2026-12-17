import { resolve } from 'node:path'

export const roots=Object.freeze(['/storage/Users/currentUser/DSH','/storage/Users/currentUser/DSH-Documents'])

// Select from fixed roots, never from a client-supplied cwd or an arbitrary parent.
export function documentRoot(source) {
  if(typeof source!=='string' || /[\x00-\x1f\\]/.test(source) || source!==resolve(source) || !/\.(docx|pptx)$/i.test(source))return
  return roots.find(root=>source.startsWith(root+'/'))
}

export function canUseRoot(policy,root) {
  if(!roots.includes(root))return false
  if(policy.mode==='danger-full-access')return true
  return policy.mode==='workspace-write' && [policy.workspaceRoot,...(policy.additionalWritableRoots||[])]
    .some(dir=>typeof dir==='string' && !!dir && (root===dir || root.startsWith(dir+'/')))
}

// Do not warm the other root just because both are allowed for interactive opens.
export function warmRoot(id,lastShell,cwd,now=Date.now()) {
  if(lastShell && now-lastShell.time<300_000)return lastShell.id===id ? lastShell.root : undefined
  return roots.includes(cwd) ? cwd : undefined
}
