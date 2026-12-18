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
/* 쿠팡 파트너스: 계산기별 관련 상품 바로가기 (계산 결과 카드 아래) */
(function(){
  try{
    var L={"재테크 책":"jiDeYksW9Q","가계부":"jiDe0yRLfo","여행용 캐리어":"jiDe24YhvE","목쿠션":"jiDe5tbNue","탁상시계":"jiDe7I5ZOm","자격증 책":"jiDe9XBn0C","계산기":"jiDfccaxy0","저금통":"jiDfeFYdY4","주식 투자 책":"jiDfgQQAQC","카드지갑":"jiDfi4v2VU","장지갑":"jiDflnxPGK","생일 선물":"jiDfnBfkzI","기념일 선물":"jiDfpP3bbg","탁상 달력":"jiDfr5NdLg","노트":"jiDfupHQHY","수납장":"jiDfwT0b48","줄자":"jiDfzmgDbE","주방 저울":"jiDfBGbf8m","캠핑 용품":"jiDfDVZ3Se","이사 박스":"jiDfGqGAua","차량용품":"jiDfJJDPFY","블랙박스":"jiDfMu5yeW","체중계":"jiDfOPYpXM","체지방 체중계":"jiDfQ4pgQ0","닭가슴살":"jiDfTiBSoK","단백질 쉐이크":"jiDfVxrLNY","출산 준비물":"jiDfXOwpr2","임부복":"jiDfZ3hlYG","메모리폼 베개":"jiDf2mDDWu","수면안대":"jiDf4CzS4i","텀블러":"jiDf6WtEJM","생수":"jiDf9mU3FY","영수증 파일":"jiDgbM4Rt6","사무용 계산기":"jiDgepcIPQ","에너지드링크":"jiDggGyXBY","부동산 책":"jmrIDTBWO4","노후 준비 책":"jn6zmIlGPk","기저귀":"js5e1ow9G8"};
    var P={salary:["재테크 책","가계부"],insurance:["가계부","재테크 책"],leave:["여행용 캐리어"],overtime:["목쿠션","에너지드링크"],severance:["재테크 책","가계부"],wage:["가계부","계산기"],worktime:["탁상시계","목쿠션"],unemployment:["자격증 책"],yearend:["영수증 파일","가계부"],holidaypay:["가계부","계산기"],loan:["재테크 책","가계부"],percent:["계산기"],savings:["저금통","가계부"],deposit:["저금통","재테크 책"],vat:["사무용 계산기","영수증 파일"],invest:["주식 투자 책","재테크 책"],installment:["카드지갑","장지갑"],lotto:["장지갑","재테크 책"],age:["생일 선물"],dday:["기념일 선물","탁상 달력"],days:["탁상 달력"],charcount:["노트"],pyeong:["수납장","줄자"],unit:["줄자","주방 저울"],dutch:["캠핑 용품"],brokerage:["이사 박스","수납장"],cartax:["차량용품","블랙박스"],bmi:["체중계","닭가슴살"],bmr:["닭가슴살","단백질 쉐이크"],pregnancy:["출산 준비물","임부복"],bodyfat:["체지방 체중계","줄자"],sleep:["메모리폼 베개","수면안대"],water:["텀블러","생수"],jeonwolse:["이사 박스","수납장"],prepay:["재테크 책","가계부"],acqtax:["부동산 책","이사 박스"],subscription:["부동산 책","가계부"],"pension-tax":["노후 준비 책","재테크 책"],refinance:["재테크 책","가계부"],"parental-leave":["출산 준비물","기저귀"],"jeonse-loan":["부동산 책","이사 박스"],"child-benefit":["기저귀","출산 준비물"],"retirement-pension":["노후 준비 책","재테크 책"],"savings-vs-deposit":["저금통","가계부"],"capital-gains-tax":["부동산 책","이사 박스"]};
    var pg=(location.pathname.split('/').pop()||'').replace(/\.html$/,'');
    var ks=P[pg];var card=document.querySelector('main .card');
    if(!ks||!card||document.querySelector('.cp-box'))return;
    var a=ks.filter(function(k){return L[k]}).map(function(k){return '<a href="https://link.coupang.com/a/'+L[k]+'" target="_blank" rel="sponsored nofollow noopener" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:12px 14px;border:1px solid var(--line,#e3e6eb);border-radius:12px;background:#fff;text-decoration:none;color:var(--ink,#1d2330);font-weight:600"><span>🛒 '+k+'</span><span style="font-size:13px;color:var(--pri,#2f6fed);white-space:nowrap">쿠팡에서 보기 →</span></a>'}).join('');
    var b=document.createElement('div');b.className='cp-box';
    b.style.cssText='margin:0 0 18px;padding:16px;border-radius:14px;background:#fffaf0;border:1px solid #f3e3bd';
    b.innerHTML='<div style="font-weight:700;font-size:15px;margin-bottom:10px">함께 보면 좋은 상품</div><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px">'+a+'</div><p style="margin:10px 0 0;font-size:12px;color:var(--sub,#5b6474)">이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.</p>';
    card.insertAdjacentElement('afterend',b);
  }catch(e){}
})();
