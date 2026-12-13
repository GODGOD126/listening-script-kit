'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..','examples','iphone-markdown');
const {prepare,count,opening}=require(path.join(root,'prepare.js'));
const raw=fs.readFileSync(path.join(root,'index.html'),'utf8').split('<textarea id="raw"')[1].split('>').slice(1).join('>').split('</textarea>')[0];
const sample=fs.readFileSync(path.join(root,'sample.md'),'utf8').trim();
const txt=s=>prepare(s).text;
assert.equal(txt(raw),sample);
assert.equal(count(sample),79);
assert.equal(opening(sample),sample);
assert.equal(opening('书'.repeat(100)),'书'.repeat(100));
assert.equal(opening('书'.repeat(101)),'书'.repeat(100));
assert.equal(opening('路'.repeat(45)+'。”'+'书'.repeat(63)),'路'.repeat(45)+'。”');
assert.equal(opening('路'.repeat(61)+'，'+'书'.repeat(48)),'路'.repeat(61)+'，');
assert.equal(opening('车'.repeat(99)+'👩‍💻继续'),'车'.repeat(99));
assert.equal(opening('车'.repeat(99)+'e\u0301继续'),'车'.repeat(99));
assert.equal(opening('。。 ✨ ✨✨\n'),'');
assert.equal(opening(' '+'书'.repeat(63)+'    '+'课'.repeat(82)),'书'.repeat(63));
const paper = '今天的读书笔记\n'+('地面还没干，树叶上有几颗水珠。').repeat(30);
assert(opening(paper).endsWith('。'));
assert(count(opening(paper))<=100);
assert.equal(prepare(paper).text,paper);
assert.equal(count(opening('📖'.repeat(50)+'  '+ '例'.repeat(40000))),100);
assert(count(raw)>100);
assert.equal(txt(sample),sample);
assert.equal(count(' \t🙂 \n一。'),3);
assert.equal(txt('\uFEFF---\r\ntitle: 注\r\n---\r\n# 主标题\r\n\r\n> 正文'),'主标题\n\n正文');
assert.equal(txt('---\n这行是正文\n---\n保留'),'---\n这行是正文\n---\n保留');
assert.equal(txt('---\ntitle: 没有结尾'), '---\ntitle: 没有结尾');
assert.equal(txt('# 标题\n- 甲\n* 乙\n> 丙'), '标题\n甲\n乙\n丙');
assert.equal(txt('1. 0 元\n2. -2 °C\n- [ ] 未完成\nC# 10'), '1. 0 元\n2. -2 °C\n- [ ] 未完成\nC# 10');
assert.equal(txt('去看[一篇文章](https://example.org/test_(one))。'), '去看一篇文章。');
assert.equal(txt('[[地点|车站]]和[[火车]]。https://example.org/p?abc=3，之后。'), '车站和火车。，之后。');
assert.equal(txt('图片![一艘船](img.jpg)和**一句话**'),'图片一艘船和一句话');
assert.equal(txt('~~~\n# 代码\nhttps://example.org/\n~~~\n# 后文'),'~~~\n# 代码\nhttps://example.org/\n~~~\n后文');
assert.equal(txt('https://example.org/'), '');
assert.equal(txt('  \n \t\n'), '');
assert.equal(txt('车'.repeat(100000)).length,100000);
assert.equal(prepare('['.repeat(20000)).text.length,20000);
assert.equal(txt('**不能删除否定词**'), '不能删除否定词');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const js=fs.readFileSync(path.join(root,'reader.js'),'utf8');
assert(html.includes('connect-src \'none\''));
assert(!/fetch\(|XMLHttpRequest|localStorage|innerHTML|sendBeacon/.test(js));
assert(html.includes('cn_kit_md_listen') && js.includes('cn_md_bijitongbu'));
assert(html.includes('id="excerpt" readonly') && html.includes('id="trial" hidden'));
assert(html.includes('核对开头，导入后再检查末尾'));
assert(!html.includes('预览里的开头和结尾'));
assert.equal(html.match(/<textarea id="sample-text"[^>]*>([^]*?)<\/textarea>/)[1],sample);
assert(html.includes('id="sample"') && html.includes('href="#sample"'));
assert(html.includes('使用这个声音') && html.includes('播放节目'));
console.log('Markdown listening sample',count(raw),'→',count(sample),'characters. Checks passed.');

// Exercise the shipped controls without a real clipboard or any browser dependencies.
async function copyPaths(){
  const vm=require('node:vm');
  const nodes=new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],{
    value:'',defaultValue:'',textContent:'',hidden:false,handlers:{},
    addEventListener(type,fn){this.handlers[type]=fn},
    replaceChildren(){}, appendChild(){}, focus(){},select(){},
    setSelectionRange(a,b){this.selection=[a,b]}
  }]));
  const el=id=>nodes.get(id);
  el('raw').defaultValue=el('raw').value=raw;
  el('sample-text').value=sample;
  el('product').href=html.match(/id="product" href="([^"]+)"/)[1].replaceAll('&amp;','&');
  const copied=[];
  const clipboard={writeText:async s=>copied.push(s)};
  const env={document:{getElementById:el,createElement:()=>({})},
    window:{NotePrep:{prepare,count,opening}},location:{href:'https://example.org/?from=bijitongbu#sample'},
    URL, navigator:{clipboard},setTimeout,clearTimeout};
  vm.runInNewContext(js,env);
  const click=id=>el(id).handlers.click();
  assert.equal(new URL(el('product').href).searchParams.get('ct'),'cn_md_bijitongbu');
  assert.equal(copied.length,0);
  await click('copy');
  assert.equal(copied.at(-1),sample);
  assert(el('status').textContent.includes('播放节目'));
  const full=sample+'\n\n第二章 窗边\n\n楼下传来扫帚划过石板的声音。天还没完全黑，他想，今晚可以晚一点开灯。';
  el('raw').value=full;el('raw').handlers.input();
  assert(!el('trial').hidden);
  await click('copy');
  assert.equal(copied.at(-1),full);
  assert(el('status').textContent.includes('需要完整版'));
  await click('copy-trial');
  assert.equal(copied.at(-1),opening(full));
  assert(count(copied.at(-1))<=100);
  assert(el('trial-status').textContent.includes('播放节目'));
  el('out').value='手动修改保留';el('out').handlers.input();
  await click('copy-sample');
  assert.equal(copied.at(-1),sample);
  assert(el('sample-status').textContent.includes('79 字'));
  assert.equal(el('out').value,'手动修改保留');
  assert.equal(el('raw').value,full);
  clipboard.writeText=async()=>{throw new Error('denied')};
  await click('copy-sample');
  assert(!el('sample-text').hidden);
  assert.deepEqual(el('sample-text').selection,[0,sample.length]);
  assert(el('sample-status').textContent.includes('系统复制'));
  let end;
  clipboard.writeText=()=>new Promise(resolve=>{end=resolve});
  const pending=click('copy');
  el('out').value='继续编辑';el('out').handlers.input();
  end(); await pending;
  assert.equal(el('status').textContent,'');
  assert.equal(el('out').value,'继续编辑');
  console.log('Sample, excerpt, full draft, fallback and edited drafts checked.');
}
copyPaths().catch(e=>{console.error(e);process.exitCode=1});
