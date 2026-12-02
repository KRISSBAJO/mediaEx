'use client'

import { useState } from 'react'
import { request } from '../library'

export default function BucketConnection({bucket,workspaceId,archive=false}:{bucket:string;workspaceId:string;archive?:boolean}) {
  const [open,setOpen]=useState(false)
  const [name,setName]=useState((bucket.slice(0,36)+'-app'))
  const [secret,setSecret]=useState('')
  const [busy,setBusy]=useState(false)
  const [notice,setNotice]=useState('')
  const [manualCopy,setManualCopy]=useState(false)

  async function issue(event:React.FormEvent) {
    event.preventDefault()
    if(busy || secret)return
    setBusy(true);setNotice('')
    try {
      const response=await request<{secret:string}>('/api/keys',{method:'POST',json:{name,scope:'bucket',bucket,expectedWorkspace:workspaceId}})
      setSecret(response.secret)
    } catch(error){setNotice(error instanceof Error?error.message:'Key creation failed.')}
    finally{setBusy(false)}
  }

  async function verify() {
    setBusy(true);setNotice('')
    const value=crypto.randomUUID()
    const path='/api/v1/buckets/'+encodeURIComponent(bucket)+'/objects?key='+encodeURIComponent('connection-tests/'+value)
    const headers={authorization:'Bearer '+secret}
    const options={headers,redirect:'error',credentials:'omit',cache:'no-store'} as const
    try {
      if (archive) {
        const read = await fetch('/api/v1/buckets/'+encodeURIComponent(bucket)+'/objects?limit=1',options)
        if (!read.ok) throw Error('Archive access check failed (HTTP '+read.status+').')
        setNotice('Verified read access to '+bucket+'.')
        return
      }
      const write=await fetch(path,{...options,method:'PUT',headers:{...headers,'if-none-match':'*'},body:value})
      if(!write.ok)throw Error('Test upload failed (HTTP '+write.status+').')
      try {
        const read=await fetch(path,options)
        if(!read.ok || await read.text()!==value)throw Error('Test file could not be read back correctly.')
      } finally {
        const cleanup=await fetch(path,{...options,method:'DELETE'})
        if(!cleanup.ok)throw Error('Test file cleanup failed (HTTP '+cleanup.status+'). Check connection-tests/'+value)
      }
      setNotice('Verified upload, download and deletion in '+bucket+'.')
    } catch(error){setNotice(error instanceof Error?error.message:'Connection test failed.')}
    finally{setBusy(false)}
  }

  function configuration(){
    return ['MEDIAEX_URL='+window.location.origin,'MEDIAEX_BUCKET='+bucket,'MEDIAEX_API_KEY='+secret,...(archive ? [] : ['ATTACHMENTS_STORE=mediaex'])].join('\n')
  }
  async function copy(){
    try {await navigator.clipboard.writeText(configuration());setNotice('Server settings copied. Store them in your app’s private environment.')}
    catch {setManualCopy(true);setNotice('Select and copy the server settings below.')}
  }
  if(!open)return <button className="btn btn-ghost btn-sm" onClick={()=>setOpen(true)}>Connect app</button>
  return <div className="stack">
    {secret ? <>
      <p>Your key is ready. Copy its settings before closing this panel.</p>
      <div><button className="btn btn-ghost" disabled={busy} onClick={verify}>{archive ? 'Test read access' : 'Test connection'}</button>{' '}
      <button className="btn btn-primary" onClick={copy}>Copy app settings</button></div>
      {manualCopy && <textarea aria-label="Private server settings" readOnly value={configuration()} rows={4}/>}
    </> : <form onSubmit={issue}>
      <label>App key name <input required minLength={2} maxLength={40} pattern="[a-z0-9][a-z0-9\x2d]{1,39}" value={name} onChange={e=>setName(e.target.value)}/></label>
      <p>{archive ? 'This key can read and add versions in' : 'This key can read, write and delete files in'} {bucket}. Store it on the app server.</p>
      <button className="btn btn-primary" disabled={busy}>Create bucket key</button>
    </form>}
    {notice && <p role="status">{notice}</p>}
    <button className="btn btn-ghost" disabled={busy} onClick={()=>{setSecret('');setNotice('');setManualCopy(false);setOpen(false)}}>Close</button>
  </div>
}
