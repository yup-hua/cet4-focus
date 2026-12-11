/* Original reading/listening practice, independent of the word scheduler. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.WordPractice=factory();})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const h=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const formats=[['all','全部听力'],['dialogue','短对话'],['short','短篇独白'],['long','长篇听力']];
  function formatOf(lesson){return ['dialogue','short','long'].includes(lesson?.format)?lesson.format:'long';}
  function formatLabel(lesson){return formats.find(([id])=>id===formatOf(lesson))[1];}
  function lessons(data,kind,format='all'){
    const list=['listening','reading'].includes(kind)&&Array.isArray(data?.[kind])?data[kind]:[];
    if(kind!=='listening')return list;
    const chosen=formats.some(([id])=>id===format)?format:'all';
    const rank={dialogue:0,short:1,long:2};
    return list.filter(l=>chosen==='all'||formatOf(l)===chosen).sort((a,b)=>Number(b.source==='local-material')-Number(a.source==='local-material')||rank[formatOf(a)]-rank[formatOf(b)]);
  }
  function grade(lesson,answers){
    if(!lesson||!Array.isArray(lesson.questions)||!Array.isArray(answers))throw new Error('Invalid exercise');
    if(answers.length!==lesson.questions.length||answers.some(v=>!Number.isInteger(v)||v<0||v>3))throw new Error('请先完成全部题目');
    const results=lesson.questions.map((q,i)=>({id:q.id,correct:answers[i]===q.answer,selected:answers[i],answer:q.answer}));
    return {score:results.filter(x=>x.correct).length,total:results.length,results};
  }
  function record(lesson,kind,answers,previous,now=new Date()){
    const result=grade(lesson,answers);
    return {kind,answers:answers.slice(),score:result.score,total:result.total,completedAt:now.toISOString(),attempts:(previous?.attempts||0)+1};
  }
  function renderCatalog(data,kind,records={},format='all'){
    const list=lessons(data,kind,format),isListening=kind==='listening',localCount=list.filter(l=>l.source==='local-material').length;
    const tabs=isListening?`<div class="listening-filters" role="group" aria-label="按听力篇幅筛选">${formats.map(([id,label])=>`<button data-action="listening-filter" data-format="${id}" aria-pressed="${format===id}" class="${format===id?'active':''}">${label}<span>${lessons(data,kind,id).length}</span></button>`).join('')}</div>`:'';
    return `${tabs}<div class="lesson-grid">${list.map((lesson,i)=>{
      const r=records[lesson.id];
      return `<article class="lesson-tile"><div class="lesson-number ${isListening?'audio-tile':''}">${isListening?'◖))':'Aa'}<small>${h(lesson.id.split('-').pop()||String(i+1).padStart(2,'0'))}</small></div><div class="lesson-tile-body"><div class="lesson-tags">${isListening?`<span class="format-tag ${formatOf(lesson)}">${formatLabel(lesson)}</span>`:''}<span>${h(lesson.topic)}</span><span>${h(lesson.difficulty)}</span>${lesson.audioVoices?`<span>${h(lesson.audioVoices)}</span>`:''}${r?`<span class="completed-tag">已完成 ${r.score}/${r.total}</span>`:''}</div><h2>${h(lesson.title)}</h2><p>${h(lesson.subtitle)}</p><div class="lesson-meta">${lesson.questions.length} 道题 · ${isListening?h(lesson.durationHint||'约 1 分钟'):lesson.body.trim().split(/\s+/).length+' 词'}</div><button class="lesson-start" data-action="open-exercise" data-kind="${kind}" data-id="${h(lesson.id)}">${r?'查看上次结果':'开始练习'} <span>↗</span></button></div></article>`;
    }).join('')}</div><div class="note-row"><i>ⓘ</i><span>${isListening?localCount?`列表中已并入 ${localCount} 套本地听力资料；配套原音频可反复播放，资料仅保存在当前浏览器。`:'音频可反复播放；提交后提供答案解析和听力原文。':'文章与题目为原创训练内容。提交后提供答案、中文解析和原文定位。'}</span></div>`;
  }
  function renderLesson(lesson,kind,attempt,rate=1){
    const isListening=kind==='listening',submitted=attempt.submitted,answers=attempt.answers;
    const answerCount=answers.filter(v=>Number.isInteger(v)).length;
    let score='';if(submitted){const g=grade(lesson,answers);score=`<section class="exercise-result"><div><span class="eyebrow">YOUR PRACTICE RESULT</span><h2>本次答对 <strong>${g.score} / ${g.total}</strong></h2><p>${g.score===g.total?'全部答对，看看解析巩固思路。':'回到原文找依据，再听或再读一遍。'}</p></div><button class="secondary" data-action="retry-exercise">再做一次 ↻</button></section>`;}
    const body=String(lesson.body||''),vocabulary=Array.isArray(lesson.vocabulary)?lesson.vocabulary:[];
    const paragraphs=lesson.dialogue?lesson.dialogue.map(t=>`<p class="dialogue-turn"><b>${h(t.speaker)}</b><span>${h(t.text)}</span></p>`).join(''):body.split(/\n\s*\n/).filter(Boolean).map(p=>`<p>${h(p)}</p>`).join('');
    const audioUrl=lesson.audioUrl||`audio/${h(lesson.id)}.mp3`;
    const transcript=paragraphs|| (lesson.pdfUrl?`<p>本套原文和解析为扫描版，<a href="${h(lesson.pdfUrl)}" target="_blank" rel="noopener">打开答案册查看</a>。</p>`:'<p>本套暂未提供可复制的文字原文。</p>');
    const audioNote=lesson.audioType==='source'?'配套原音频 · 可反复播放':lesson.dialogue?'男声 / 女声分角色 · 合成语音':'可反复播放 · 英语合成语音';
    const passage=isListening?`<section class="audio-panel"><div class="audio-panel-top"><span class="audio-symbol">◖))</span><div><strong>先听一遍，再选答案</strong><p>${audioNote}</p></div><label class="audio-speed">倍速 <select id="listening-speed" aria-label="听力播放速度">${[.75,1,1.25,1.5].map(v=>`<option value="${v}" ${v===rate?'selected':''}>${v}×</option>`).join('')}</select></label></div><audio id="listening-audio" controls preload="metadata" data-rate="${rate}" src="${h(audioUrl)}">当前浏览器不支持音频播放，请使用系统浏览器。</audio><p id="audio-error" class="audio-error" hidden>音频暂未加载，请检查文件，或<a href="${h(audioUrl)}" target="_blank" rel="noopener">直接打开音频</a>。</p><details class="transcript" ${submitted?'open':''}><summary>查看听力原文 <span>建议先完成作答</span></summary><div class="english-passage">${transcript}</div></details></section>`:`<section class="reading-panel"><div class="passage-label">READ THE PASSAGE · ${body.trim().split(/\s+/).length} WORDS</div><div class="english-passage">${paragraphs}</div></section>`;
    const questions=lesson.questions.map((q,i)=>`<fieldset class="comprehension-question" id="question-${i}"><legend><span>${i+1}</span>${h(q.prompt)}</legend><div class="comprehension-options">${q.options.map((option,j)=>`<label class="comprehension-option ${submitted?(j===q.answer?'answer-correct':j===answers[i]?'answer-wrong':''):''}"><input type="radio" name="exercise-${h(q.id)}" value="${j}" data-question="${i}" ${answers[i]===j?'checked':''} ${submitted?'disabled':''}><span class="answer-letter">${'ABCD'[j]}</span><span>${h(option)}</span>${submitted&&j===q.answer?'<b class="correct-mark">✓</b>':''}</label>`).join('')}</div>${submitted?`<div class="question-explanation"><b>${answers[i]===q.answer?'✓ 回答正确':'正确答案：'+'ABCD'[q.answer]}</b><p>${h(q.explanation)}</p>${q.quote?`<blockquote>${h(q.quote)}</blockquote>`:''}</div>`:''}</fieldset>`).join('');
    const questionPanel=isListening&&!attempt.showQuestions?`<section class="questions-column listen-hidden-panel"><span class="eyebrow">LISTEN FIRST.</span><h2>先听音频，再看题目</h2><p>题干和选项暂时隐藏。音频播放完后会自动显示。</p><button class="primary" data-action="show-listening-questions">提前显示题目 →</button></section>`:`<section class="questions-column"><h2>根据${isListening?'听到':'读到'}的内容作答</h2>${questions}<div class="exercise-submit"><span id="answered-count">已选 ${answerCount} / ${lesson.questions.length} 题</span><button class="primary" data-action="${submitted?'next-exercise':'submit-exercise'}">${submitted?'下一篇练习':'提交答案，看解析'} →</button></div></section>`;
    return `<div class="exercise-shell"><div class="study-top"><button data-action="nav" data-page="${kind}">← 返回${isListening?'听力':'阅读'}列表</button><span>${isListening?formatLabel(lesson)+' · '+h(lesson.durationHint):'原创练习'} · ${h(lesson.difficulty)}</span></div><div class="exercise-heading"><span class="eyebrow">${isListening?'LISTEN FOR MEANING.':'READ BETWEEN THE LINES.'}</span><h1>${h(lesson.title)}</h1><p>${h(lesson.subtitle)}</p></div>${score}<div class="comprehension-layout"><div class="passage-column">${passage}${vocabulary.length?`<details class="vocabulary-notes"><summary>本篇重点词汇 <span>${vocabulary.length} 词</span></summary>${vocabulary.map(w=>`<div><b>${h(w.word)}</b><span>${h(w.meaning)}</span></div>`).join('')}</details>`:''}</div>${questionPanel}</div></div>`;
  }
  return {lessons,formatOf,formatLabel,grade,record,renderCatalog,renderLesson};
});
