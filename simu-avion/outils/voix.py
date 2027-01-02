"""Voix du cockpit (modèle kokoro-int8-multi-lang-v1_0, Apache 2.0). usage : voix.py <dossier kokoro> A|B|P (Airbus, Boeing, cabine) [voix à refaire…]"""
import sys, json, base64, subprocess, io, numpy as np, soundfile as sf, sherpa_onnx as so
d=sys.argv[1]
t=so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(kokoro=so.OfflineTtsKokoroModelConfig(model=d+'/model.int8.onnx',voices=d+'/voices.bin',tokens=d+'/tokens.txt',data_dir=d+'/espeak-ng-data',lexicon=d+('/lexicon-us-en.txt' if sys.argv[2]=='B' or 'beurre' in sys.argv else '/lexicon-gb-en.txt')),num_threads=2)))
C={'stall':'Stall!','sinkrate':'Sink rate!','pullup':'Pull up!','terrain':'Terrain!','terrainahead':'Terrain ahead!','toolowgear':'Too low, gear!','toolowflaps':'Too low, flaps!','toolowterrain':'Too low, terrain!','dontsink':"Don't sink!",'glideslope':'Glide slope.','bankangle':'Bank angle!','minimums':'Minimums!','minimum':'Minimum!','hundredabove':'Hundred above.','approachingmin':'Approaching minimums.',
'2500':'Two thousand five hundred.','1000':'One thousand.','500':'Five hundred.','400':'Four hundred.','300':'Three hundred.','200':'Two hundred.','100':'One hundred.','50':'Fifty.','40':'Forty.','30':'Thirty.','20':'Twenty.','10':'Ten.','5':'Five.','retard':'Retard!','v1':'Vee one.','rotate':'Rotate.','v2':'Vee two.','positiverate':'Positive rate.','gearup':'Gear up.','geardown':'Gear down.','eighty':'Eighty knots.','hundredkt':'One hundred knots.','speed':'Speed, speed, speed!','windshear':'Wind shear! Wind shear! Wind shear!','overspeed':'Overspeed!','engfire':'Engine fire!','engfail':'Engine failure!','spoilers':'Spoilers.','reverse':'Reverse green.','autopilot':'Autopilot.'}
P={'takeoff':'Cabin crew, please be seated for take-off.','landing':'Cabin crew, prepare for landing.','welcome':'Ladies and gentlemen, welcome aboard. Please fasten your seat belts.','arrived':'Ladies and gentlemen, welcome to your destination. Please remain seated until the seat belt sign is switched off.','brace':'Brace! Brace! Brace!','evacuate':'Evacuate! Evacuate! Evacuate!','unfasten':'Unfasten seat belts! Leave everything! Come this way!','jump':'Jump! Jump and slide!','raft':'Life vests on! Step into the raft!','cruise':'Ladies and gentlemen, we have reached our cruising altitude.'}
F='highpass=f=260,lowpass=f=5200,acompressor=threshold=-22dB:ratio=5:attack=3:release=60:makeup=4,equalizer=f=1900:t=q:w=1:g=4,'
def un(txt,sid,vit,f):
    for tx,v in((txt,vit),(txt,1),(txt.replace('!','.'),1),(txt.rstrip('!.'),.95),(txt.rstrip('!.')+'?',1),(txt.rstrip('!.')+', '+txt,1)):   # le modèle rend parfois un silence : autre tournure
        a=t.generate(tx,sid=sid,speed=v); x=np.array(a.samples); i=np.where(abs(x)>.012)[0]
        if len(i)>2500: break
    else: raise SystemExit('muet : '+txt)
    x=x[max(0,i[0]-200):i[-1]+1200]; x=x/abs(x).max()*.9
    b=io.BytesIO(); sf.write(b,x,a.sample_rate,format='WAV')
    m=subprocess.run(['ffmpeg','-loglevel','error','-i','-','-af',f+'alimiter=limit=0.95','-ar','22050','-ac','1','-b:a','48k','-f','mp3','-'],input=b.getvalue(),stdout=subprocess.PIPE,check=True).stdout
    return base64.b64encode(m).decode(),len(x)/a.sample_rate
q=sys.argv[2]; f=f'../jeu/donnees/voix{q}.json'; seules=sys.argv[3:]; o=json.load(open(f)) if seules else {}
# voix de fête, hors du poste : nette, sans effet de radio
G={'beurre':('Butter landing!',13,.95)}
for k,v in {**(P if q=='P' else C),**(G if q=='P' else {})}.items():
    if seules and k not in seules: continue
    if k in G: o[k],n=un(*G[k],'highpass=f=90,acompressor=threshold=-20dB:ratio=3:attack=5:release=80:makeup=2,'); print(q,k,round(n,2),end='; ',flush=True); continue
    o[k],n=un(v,*{'A':(26,1.12,F),'B':(16,1.1,F),'P':(21,1,'highpass=f=350,lowpass=f=3600,aecho=.8:.5:30:.25,')}[q]); print(q,k,round(n,2),end='; ',flush=True)
json.dump(o,open(f,'w'),separators=(',',':'))
