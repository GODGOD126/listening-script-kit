'use strict';
/* A deliberately small Markdown subset. Keep uncertain syntax for review. */
(function(scope) {
  const count = s => Array.from(s.replace(/\s/gu, '')).length;
  // One introductory excerpt. The editable text and downloaded Markdown stay complete.
  function opening(text) {
    const source = text.trim().replace(/[ \t]{2,}/g,' ').replace(/\n{3,}/g,'\n\n');
    const clusters = typeof Intl.Segmenter === 'function'
      ? new Intl.Segmenter('zh', {granularity:'grapheme'}).segment(source) : source;
    let prefix = '', strong = '', soft = '', n = 0, complete = true;
    for(const item of clusters){
      const g = typeof item === 'string' ? item : item.segment;
      const add = count(g);
      if(n+add>100){complete=false;break}
      prefix+=g;n+=add;
      if(n>=36 && /[。！？!?；;]$/.test(g)) strong=prefix;
      if(n>=36 && g==='.' && /\s/.test(source[prefix.length]||' '))strong=prefix;
      if(n>=60 && /[\s，、,:：]/u.test(g))soft=prefix.trim();
      if(strong && /^["」』”’）】]$/.test(g) && prefix.slice(0,-g.length)===strong)strong=prefix;
    }
    const clip = (complete?prefix:strong||soft||prefix).trim();
    return /[\p{L}\p{N}]/u.test(clip)?clip:'';
  }
  function prepare(raw) {
    const lines = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n');
    const notes = new Map();
    const warn = msg => notes.set(msg, (notes.get(msg)||0)+1);
    const title = '已移除开头的笔记属性';
    const output = [];
    let fence = '';
    let start = lines.findIndex(x=>x.trim());
    if(start===-1) start=0;
    if(lines[start].trim()==='---') {
      const end=lines.findIndex((x,i)=>i>start && /^(?:---|\.\.\.)\s*$/.test(x));
      const first=lines.slice(start+1,end>start ? end : start+1).find(x=>x.trim() && !x.trimStart().startsWith('#'));
      if(end>start && first && /^[\p{L}\p{N}_.-][^:]{0,70}:\s/u.test(first)) {
        warn(title);
        start=end+1;
      } else warn('开头的分隔线未识别为完整属性，已保留');
    }
    const kept=(label,replacement)=>{warn(label);return replacement};
    for(let i=start;i<lines.length;i++) {
      let ln=lines[i];
      const delimiter=ln.match(/^\s{0,3}(\x60{3,}|~{3,})/);
      if(delimiter || fence) {
        if(!fence){fence=delimiter[1];warn('代码块按原样保留，请决定是否朗读')}
        else if(delimiter && delimiter[1][0]===fence[0] && delimiter[1].length>=fence.length) fence='';
        output.push(ln);continue;
      }
      if (/^\s*\|.+\||^\s*(?:\d{1,7}[.)]\s+|[-*+] \[[ xX]\])|\[\^|<\w+[\s>]|!\[\[/.test(ln)) {
        warn('表格、序号、任务或嵌入内容需要你核对');
      }
      // Do not erase unchecked tasks, numeric values, negatives, quoted code or headings such as C#.
      ln=ln.replace(/^\s{0,3}(?:>\s?)+/,()=>kept('已去掉引用标记',''))
           .replace(/^\s{0,3}#{1,6}\s+/,()=>kept('已保留标题文字',''))
           .replace(/^\s{0,3}[-*+]\s+(?!\[[ xX]\])/,()=>kept('已去掉无序列表标记',''))
           .replace(/(?<!!)\[\[([^\]|\n]{1,700})(?:\|([^\]\n]{1,700}))?\]\]/g,
             (_,target,alias)=>kept('双链保留显示文字',alias||target))
           .replace(/(!?)\[([^\]\n]{0,700})\]\(((?:[^\s()\n]|\([^()\n]{0,300}\)){1,1024})(?:\s+"[^"\n]{0,250}")?\)/g,
             (_,image,label,target)=>kept(image?'图片只保留说明文字':'链接只保留可读文字',label))
           .replace(/<https?:\/\/[^<>\s]+>/gi,()=>kept('已移除网址',''))
           .replace(/https?:\/\/[a-z0-9._~:/?#[\]@!$&'()*+,;=%-]+/gi,
             url=>kept('已移除网址', (url.match(/[.,;!?]+$/)||[''])[0]))
           .replace(/\*\*([^*\n]{1,1024})\*\*/g,(_,body)=>kept('保留加粗文字',body));
      if(/https?:|!\[|[\x60]|^(\s*[-*_]){3,}\s*$/.test(ln))warn('还有部分链接、代码或分隔线，请核对');
      output.push(ln.trimEnd());
    }
    return {text:output.join('\n').replace(/\n{3,}/g,'\n\n').trim(),notes:[...notes.entries()]};
  }
  const api={count,prepare,opening};
  if(typeof module!=='undefined' && module.exports) module.exports=api;
  else scope.NotePrep=api;
})(globalThis);
