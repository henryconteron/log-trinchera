"""Muestreador MCMC pequeño para modelos de secuencia con la sintaxis de OxCal.

Sirve para comprobar el código que genera el log sin depender de OxCal. No lo reemplaza.
Previas de Bronk Ramsey (2001, 2009): grupos uniformes entre límites, límite cero (rampa) y
factor de tramo total. Lee Sequence, Phase, Boundary, Zero_Boundary, Date, R_Date y C_Date.

Uso:
  python3 tests/python/secuencia_oxcal.py tests/penrose.oxcal intcal09.14c
  node -e 'process.stdout.write(require("./tests/penrose.js")("limite").texto)' > app.oxcal
  python3 tests/python/secuencia_oxcal.py app.oxcal intcal09.14c

La curva es el archivo .14c que distribuyen IntCal y OxCal. No se incluye aquí."""
import re,sys,numpy as np
def curva(ruta):
    f=[l.split(',')[:3] for l in open(ruta,encoding='latin1') if l.strip() and not l.startswith(('#','!'))]
    a=np.array(f,float); a=a[np.argsort(a[:,0])]; return 1950-a[::-1,0],a[::-1,1],a[::-1,2]   # AD ascendente
def leer(t):
    t=re.sub(r'/\*.*?\*/','',t,flags=re.S); t='\n'.join(re.sub(r'//.*','',l) for l in t.split('\n'))
    ev=[];grupo=0;fase=None;seq=[]   # seq: lista de listas de índices (una por posición)
    for m in re.finditer(r'(\w+)\(([^()]*(?:\([^()]*\))?[^()]*)\)|([{}])',t):
        if m[3]:
            if m[3]=='}' and fase is not None: seq.append(fase); fase=None
            continue
        k=m[1]; a=[q.strip().strip('"') for q in re.split(r',(?![^()]*\))',m[2])]
        if k in('Plot','Sequence','Options','Outlier_Model'):continue
        if k=='Phase': fase=[];continue
        e={'n':a[0],'k':k}
        if k=='R_Date': e.update(mu=float(a[1]),s=float(a[2]))
        elif k in('C_Date','C_Combine'): e.update(mu=float(a[1]),s=float(a[2]))
        elif k=='Date' and len(a)>1:
            u=re.match(r'U\(([-\d.]+),([-\d.]+)\)',a[1]); e.update(lo=float(u[1]),hi=float(u[2]))
        elif k=='Boundary' and len(a)>1: e['fijo']=float(a[1])
        i=len(ev); ev.append(e)
        if fase is not None: fase.append(i)
        else: seq.append([i])
    return ev,[g for g in seq if g]
def muestrear(texto,cur,cadenas=1500,iters=6000,quema=2500,semilla=1,limites=(-48000,2020)):
    ev,seq=leer(texto); rg=np.random.default_rng(semilla); n=len(ev); cx,cy,cs=cur
    lim=[i for i,e in enumerate(ev) if e['k'] in('Boundary','Zero_Boundary')]; pos={}
    for p,g in enumerate(seq):
        for i in g: pos[i]=p
    # grupos entre límites consecutivos
    grupos=[(a,b,[i for i in range(n) if i not in lim and pos[a]<pos[i]<pos[b]]) for a,b in zip(lim,lim[1:])]
    de={}
    for q,(a,b,m) in enumerate(grupos):
        for i in m+[a,b]: de.setdefault(i,[]).append(q)
    def veros(i,x):
        e=ev[i]
        if e['k']=='R_Date':
            m=np.interp(x,cx,cy); s2=np.interp(x,cx,cs)**2+e['s']**2; return -.5*(e['mu']-m)**2/s2-.5*np.log(s2)
        if e['k'] in('C_Date','C_Combine'): return -.5*((x-e['mu'])/e['s'])**2
        if 'lo' in e: return np.where((x>=e['lo'])&(x<=e['hi']),0,-np.inf)
        return np.zeros_like(x)
    def previa(q,X):
        a,b,m=grupos[q]; A,B=X[a],X[b]; L=B-A; r=np.where(L>0,0.,-np.inf); L=np.maximum(L,1e-9)
        za,zb=ev[a]['k']=='Zero_Boundary',ev[b]['k']=='Zero_Boundary'
        if not m: return r
        if za and not zb:
            for i in m: r=r+np.log(np.maximum(2*(X[i]-A),1e-300))-2*np.log(L)
        elif zb and not za:
            for i in m: r=r+np.log(np.maximum(2*(B-X[i]),1e-300))-2*np.log(L)
        else: r=r-len(m)*np.log(L)
        return r
    def tramo(X):
        S=np.maximum(X[lim[-1]]-X[lim[0]],1e-9); return -(len(lim)-2)*np.log(S)
    # inicio ordenado: centro aproximado de cada posición y luego se ordena
    c=np.full(n,np.nan)
    for i,e in enumerate(ev):
        if e['k']=='R_Date': c[i]=cx[np.argmin(abs(cy-e['mu']))]
        elif 'mu' in e: c[i]=e['mu']
        elif 'fijo' in e: c[i]=e['fijo']
        elif 'lo' in e: c[i]=(e['lo']+e['hi'])/2
    X=np.empty((n,cadenas)); prev=None
    y=[np.nanmean(c[g]) if np.any(~np.isnan(c[g])) else np.nan for g in seq]
    k=np.where(~np.isnan(y))[0]; y=np.interp(range(len(y)),k,np.array(y)[k]); y=np.maximum.accumulate(y)+np.arange(len(y))*1.0
    y[0]-=500 if np.isnan(c[seq[0][0]]) else 0
    for p,g in enumerate(seq):
        for i in g: X[i]=ev[i].get('fijo',y[p])
    # si hay fijo al final, garantiza orden
    for p in range(len(seq)-2,-1,-1):
        for i in seq[p]: X[i]=np.minimum(X[i],np.min(X[seq[p+1]],axis=0)-1)
    paso=np.full(n,200.); libre=[i for i in range(n) if 'fijo' not in ev[i]]; G=[]
    ac=np.zeros(n)
    for t in range(iters):
        for i in libre:
            p=pos[i]; lo=np.max(X[seq[p-1]],axis=0) if p else np.full(cadenas,limites[0]); hi=np.min(X[seq[p+1]],axis=0) if p<len(seq)-1 else np.full(cadenas,limites[1])
            esc=paso[i]*np.where(rg.random(cadenas)<.2,8,1); nu=X[i]+esc*rg.standard_normal(cadenas); val=(nu>lo)&(nu<hi)
            viejo=X[i].copy(); lv=veros(i,viejo)+sum(previa(q,X) for q in de[i])+(tramo(X) if i in(lim[0],lim[-1]) else 0)
            X[i]=np.where(val,nu,viejo); ln=veros(i,X[i])+sum(previa(q,X) for q in de[i])+(tramo(X) if i in(lim[0],lim[-1]) else 0)
            ok=val&(np.log(rg.random(cadenas))<ln-lv); X[i]=np.where(ok,X[i],viejo); ac[i]+=ok.mean()
        if t<quema and t%50==49:
            r=ac/50; paso=np.clip(paso*np.where(r>.45,1.5,np.where(r<.2,.6,1)),2,8000); ac[:]=0
        if t>=quema and t%10==0: G.append(X.copy())
    G=np.concatenate(G,axis=1); return {e['n']:1950-G[i] for i,e in enumerate(ev)},ev
def resumen(v): return dict(media=v.mean(),dos_sigma=2*v.std(),p5=np.percentile(v,5),p50=np.percentile(v,50),p95=np.percentile(v,95))


if __name__ == '__main__':
    r,ev=muestrear(open(sys.argv[1],encoding='utf8').read(),curva(sys.argv[2]),cadenas=600,iters=5000,quema=2000)
    for e in ev:
        if 'mu' not in e:
            s=resumen(r[e['n']]); print(e['k'].ljust(14),e['n'].ljust(12),*[f"{k}={s[k]:.0f}" for k in s])
