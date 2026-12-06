/* 척척계산기 공통 편의 기능: 입력 즉시 자동 계산, 금액·기간 읽기 도우미 */
(function(){
  // 1) '계산하기' 버튼이 있는 카드는 값을 바꾸면 바로 다시 계산
  document.querySelectorAll('.card').forEach(function(c){
    var b=c.querySelector('button[onclick]');if(!b)return;
    var t=null,run=function(){clearTimeout(t);t=setTimeout(function(){try{b.click()}catch(e){}},150)};
    c.addEventListener('input',function(e){if(e.target.matches('input,select,textarea'))run()});
    c.addEventListener('change',run);
    c.addEventListener('keydown',function(e){if(e.key==='Enter'&&e.target.matches('input')){e.preventDefault();try{b.click()}catch(x){}}});
    try{b.click()}catch(e){}
  });
  // 2) 금액(원·만원)·개월 입력칸 아래에 읽기 쉬운 한글 단위 표시
  var kor=function(n){n=Math.round(n);if(n<10000)return n.toLocaleString('ko-KR')+'원';var e=Math.floor(n/1e8),m=Math.floor(n%1e8/1e4),r=n%1e4,s=[];if(e)s.push(e.toLocaleString('ko-KR')+'억');if(m)s.push(m.toLocaleString('ko-KR')+'만');return s.join(' ')+(r?' '+r.toLocaleString('ko-KR'):'')+'원'};
  var hint=function(inp){
    if(!inp||inp.type!=='number')return;var lb=inp.id&&document.querySelector('label[for="'+inp.id+'"]');if(!lb){var box=inp.parentElement;lb=box&&box.querySelector('label')}if(!lb)return;
    var tx=lb.textContent,v=parseFloat(inp.value),out='';
    if(/만원/.test(tx)){if(v>0)out=kor(v*1e4)}
    else if(/\([^)]*원[^)]*\)/.test(tx)&&!/%/.test(tx)){if(v>=10000)out=kor(v)}
    else if(/\(개월\)/.test(tx)){if(v>=12)out=Math.floor(v/12)+'년'+(v%12?' '+v%12+'개월':'')}
    var h=inp.nextElementSibling;
    if(!h||!h.classList.contains('khint')){if(!out)return;h=document.createElement('small');h.className='khint';h.style.cssText='display:block;margin-top:4px;font-size:13px;opacity:.65';inp.insertAdjacentElement('afterend',h)}
    h.textContent=out?'= '+out:'';
  };
  document.addEventListener('input',function(e){hint(e.target)});
  document.addEventListener('change',function(e){if(e.target.matches('select'))setTimeout(function(){document.querySelectorAll('input[type=number]').forEach(hint)},0);else hint(e.target)});
  document.querySelectorAll('input[type=number]').forEach(hint);
  // 3) 계산 결과 카드 바로 아래(설명 위)에 디스플레이 광고 1개
  try{
    var c=document.querySelector('main .content');
    if(c&&!document.querySelector('ins[data-ad-slot="8473365199"]')){
      var w=document.createElement('div');w.className='ad-slot';w.style.cssText='margin:24px 0 8px;min-height:100px';
      w.innerHTML='<ins class="adsbygoogle" style="display:block" data-ad-client="ca-pub-7625393455965899" data-ad-slot="8473365199" data-ad-format="auto" data-full-width-responsive="true"></ins>';
      c.parentNode.insertBefore(w,c);(window.adsbygoogle=window.adsbygoogle||[]).push({});
    }
  }catch(e){}
})();
