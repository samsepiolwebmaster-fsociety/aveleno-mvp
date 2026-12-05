// Afronaute — apparition au défilement + pilule du bas. Aucun traceur.
(function(){
  var els=[].slice.call(document.querySelectorAll('.rv'));
  if('IntersectionObserver' in window){
    var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target);}});},{rootMargin:'0px 0px -8% 0px'});
    els.forEach(function(el){io.observe(el);});
  } else els.forEach(function(el){el.classList.add('in');});
  var dock=document.querySelector('.dock');
  if(dock){
    var seuil=function(){dock.classList.toggle('on',window.scrollY>window.innerHeight*.55);};
    window.addEventListener('scroll',seuil,{passive:true});seuil();
  }
})();
