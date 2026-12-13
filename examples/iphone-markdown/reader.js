'use strict';
(()=>{
  const $=id=>document.getElementById(id);
  const {count,prepare,opening}=window.NotePrep;
  const source=$('raw'), result=$('out'), initial=source.defaultValue;
  const file=$('upload'), status=$('status'), limit=1024*1024;
  const notes=$('changes'), hint=$('check');
  let modified=false,sourceChanged=false,lastRaw='',mode='',timer;
  if(new URL(location.href).searchParams.get('from')==='bijitongbu'){
    const a=$('product'),u=new URL(a.href);
    u.searchParams.set('ct','cn_md_bijitongbu');
    a.href=u.href;
  }
  let copyId=0;
  function tell(message) {
    copyId++;
    status.textContent=message;
    $('trial-status').textContent='';
    $('sample-status').textContent='';
  }
  function check() {
    const n=count(result.value);
    $('after').textContent=n+' 字';
    const sample=n>100 && !sourceChanged && opening ? opening(result.value) : '';
    $('trial').hidden=!sample;
    $('excerpt').value=sample;
    $('trial-label').textContent='先用开头 '+count(sample)+' 字免费试声音';
    if(!sample)$('trial').open=false;
    $('copy').disabled=$('export').disabled=!n;
    hint.textContent=sourceChanged?'原笔记已更新，已保留你修改的听稿。可重新整理。':
      !n?'打开一个文件，或在原笔记里粘贴文字。':
      !/[\p{L}\p{N}]/u.test(result.value)?'请加入可以朗读的文字或数字。':
      n<=100?'这份听稿在自听的免费体验范围内。':'这份听稿超过 100 字。在自听生成全文需要完整版。';
    $('rebuild').hidden=!modified;
    if(sourceChanged){$('options').open=true;notes.replaceChildren()}
  }
  function redraw() {
    clearTimeout(timer);
    const s=source.value;
    $('before').textContent=count(s)+' 字';
    $('reset').textContent=s===initial?'用自己的笔记':'载入示例';
    if(modified){sourceChanged=lastRaw!==s;check();return}
    notes.replaceChildren();
    lastRaw=s;sourceChanged=false;
    if(s.length>limit){
      result.value='';check();hint.textContent='内容过长，请截取一部分再试。';return;
    }
    const clean=prepare(s);
    result.value=clean.text;
    clean.notes.forEach(([label,n])=>{
      const li=document.createElement('li');
      li.textContent=label+(n>1?'（'+n+' 处）':'');
      notes.appendChild(li);
    });
    if(!clean.notes.length) {
      const li=document.createElement('li');
      li.textContent='没有检测到需要移除的常见标记。';
      notes.appendChild(li);
    }
    check();
  }
  // Never discard the reader's edits on file import, sample reset or regeneration.
  function confirmChange(kind,message) {
    if(mode===kind){mode='';return true}
    mode=kind;tell(message+' 再点一次确认。');return false;
  }
  function replaceWith(text){
    mode='';modified=false;sourceChanged=false;
    source.value=text;tell('');redraw();
  }
  source.addEventListener('input',()=>{
    mode='';tell('');clearTimeout(timer);
    if(source.value.length>26000 && !modified){
      $('copy').disabled=$('export').disabled=true;
      $('trial').hidden=true;$('excerpt').value='';
      hint.textContent='正在整理…';timer=setTimeout(redraw,180);
    } else redraw();
  });
  result.addEventListener('input',()=>{
    clearTimeout(timer);mode='';modified=true;sourceChanged=lastRaw!==source.value;tell('');check()
  });
  $('redo').addEventListener('click',()=>{
    if(modified && !confirmChange('redo','将用当前原笔记替换手改的听稿。')) return;
    replaceWith(source.value);
  });
  $('reset').addEventListener('click',()=>{
    const isSample=source.value===initial;
    if((modified || (!isSample && source.value.trim())) &&
      !confirmChange('sample','当前原笔记和听稿将被替换。')) return;
    replaceWith(isSample?'':initial);
    if(isSample)source.focus();
  });
  $('open').addEventListener('click',()=>{
    if((modified || (source.value!==initial && source.value.trim())) &&
       !confirmChange('open','新文件将替换当前原笔记和听稿。'))return;
    mode='';file.click();
  });
  file.addEventListener('change',async()=>{
    const f=file.files[0];file.value='';
    if(!f)return;
    if(f.size>limit||!/\.(?:md|markdown|txt)$/i.test(f.name)){tell('请选不超过 1 MB 的 .md、.markdown 或 .txt 文件。');return}
    const prior=source.value,prev=result.value;
    try{
      const body=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());
      if(body.includes('\u0000'))throw Error();
      if(!body.trim()){tell('文件内容为空，已保留当前文本。');return}
      if(prior!==source.value||prev!==result.value){tell('发现刚才的编辑，已保留原内容。');return}
      replaceWith(body);tell('已在本机打开文件，原文件保持不变。');
    }catch{tell('请把原笔记存成 UTF-8 文本再试。')}
  });
  async function copyText(field,feedback,description){
    mode='';
    const s=field.value;
    if(!s.trim())return;
    tell('');
    const key=copyId;
    const size=count(s);
    $('sample-text').hidden=true;
    try{
      await navigator.clipboard.writeText(s);
      if(key!==copyId||s!==field.value)return;
      feedback.textContent='已复制'+description+'（'+size+' 字）。'+
        (size>100?'生成全文需要完整版。想先免费试听，可以只复制开头一段。':
        '在自听点「新建一期节目」→「粘贴」→「继续设置」。点「生成节目」，完成后点「播放节目」。');
    }catch{
      if(key!==copyId||s!==field.value)return;
      field.hidden=false;field.focus();field.select();field.setSelectionRange(0,s.length);
      feedback.textContent='已选中'+description+'，请使用系统复制。';
    }
  }
  $('copy').addEventListener('click',()=>copyText(result,status,'听稿'));
  $('copy-trial').addEventListener('click',()=>copyText($('excerpt'),$('trial-status'),'开头'));
  $('copy-sample').hidden=false;
  $('copy-sample').addEventListener('click',()=>copyText($('sample-text'),$('sample-status'),'《回家的路》'));
  $('export').addEventListener('click',()=>{
    mode='';
    const s=result.value.trim();
    if(!s)return;
    const blob=new Blob([s+'\n'],{type:'text/markdown;charset=utf-8'});
    const a=document.createElement('a');
    a.download=source.value===initial&&!modified?'回家的路.md':'我的听稿.md';
    a.href=URL.createObjectURL(blob);
    document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),60000);
    tell('在下载列表或「文件」中找到这份 .md 听稿。');
  });
  redraw();
})();
