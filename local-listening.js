(function(root){
  'use strict';
  const DB_NAME='wordstep-local-listening-v1',STORE='lessons';
  const urls=new Map();
  function openDB(){
    if(!('indexedDB'in root))return Promise.reject(new Error('当前浏览器不支持本地资料保存。'));
    return new Promise((resolve,reject)=>{
      const request=indexedDB.open(DB_NAME,1);
      request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains(STORE))db.createObjectStore(STORE,{keyPath:'id'});};
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error||new Error('本地资料数据库无法打开。'));
    });
  }
  function allRecords(db){
    return new Promise((resolve,reject)=>{
      const request=db.transaction(STORE,'readonly').objectStore(STORE).getAll();
      request.onsuccess=()=>resolve(request.result||[]);
      request.onerror=()=>reject(request.error||new Error('读取本地资料失败。'));
    });
  }
  function saveRecords(db,records){
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(STORE,'readwrite');
      tx.oncomplete=()=>resolve();
      tx.onerror=()=>reject(tx.error||new Error('保存失败，可能是设备存储空间不足。'));
      tx.onabort=()=>reject(tx.error||new Error('保存失败，可能是设备存储空间不足。'));
      for(const record of records)tx.objectStore(STORE).put(record);
    });
  }
  async function importFiles(fileList){
    const files=Array.from(fileList||[]);
    const manifestFile=files.find(file=>file.name.toLowerCase()==='listening-package.json'||file.name.toLowerCase().endsWith('.json'));
    if(!manifestFile)throw new Error('请选择 listening-package.json 和对应音频文件。');
    const manifest=JSON.parse(await manifestFile.text());
    if(manifest.app!=='wordstep-local-listening'||!Array.isArray(manifest.sets)||!manifest.sets.length)throw new Error('这不是有效的听力练习包。');
    const byName=new Map(files.map(file=>[file.name.toLowerCase(),file]));
    const records=manifest.sets.map(lesson=>{
      const audio=byName.get(String(lesson.audioFile||'').toLowerCase());
      if(!audio)throw new Error('缺少音频文件：'+lesson.audioFile);
      if(!Array.isArray(lesson.questions)||lesson.questions.length!==25)throw new Error('练习包题目数量不完整。');
      const pdf=lesson.pdfFile?byName.get(String(lesson.pdfFile).toLowerCase())||null:null;
      const clean={...lesson};delete clean.audioUrl;delete clean.pdfUrl;
      return {id:lesson.id,lesson:clean,audio,pdf,updatedAt:Date.now()};
    });
    const db=await openDB();
    try{await saveRecords(db,records);}finally{db.close();}
    return {sets:records.length,questions:records.reduce((n,r)=>n+r.lesson.questions.length,0)};
  }
  async function loadLessons(){
    const db=await openDB();let records;
    try{records=await allRecords(db);}finally{db.close();}
    return records.sort((a,b)=>a.id.localeCompare(b.id)).map(record=>{
      let entry=urls.get(record.id);
      if(!entry||entry.audioBlob!==record.audio||entry.pdfBlob!==record.pdf){
        if(entry){URL.revokeObjectURL(entry.audioUrl);if(entry.pdfUrl)URL.revokeObjectURL(entry.pdfUrl);}
        entry={audioBlob:record.audio,pdfBlob:record.pdf,audioUrl:URL.createObjectURL(record.audio),pdfUrl:record.pdf?URL.createObjectURL(record.pdf):''};
        urls.set(record.id,entry);
      }
      return {...record.lesson,audioUrl:entry.audioUrl,pdfUrl:entry.pdfUrl};
    });
  }
  async function clear(){
    const db=await openDB();
    try{await new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).clear();tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});}
    finally{db.close();}
    for(const entry of urls.values()){URL.revokeObjectURL(entry.audioUrl);if(entry.pdfUrl)URL.revokeObjectURL(entry.pdfUrl);}
    urls.clear();
  }
  root.LocalListening={importFiles,loadLessons,clear};
})(window);
