# mesures de lumière et de teinte dans une photo
import io,math,numpy as np
from PIL import Image
def blanc(I):
    """lumière de la photo : le haut des tons clairs et peu colorés, hors ciel"""
    H=I.shape[0];Z=I[int(H*.30):int(H*.62)].reshape(-1,3).astype(float);m=Z.max(1);s=(m-Z.min(1))/np.maximum(m,1);k=(s<.22)
    if k.sum()<200:return np.array([215.]*3)
    return np.clip(np.percentile(Z[k],96,axis=0),150,255)
def hsv(c):
    m=c.max(-1);n=c.min(-1);d=np.maximum(m-n,1e-6);r,g,b=c[...,0],c[...,1],c[...,2];h=np.where(m==r,((g-b)/d)%6,np.where(m==g,(b-r)/d+2,(r-g)/d+4))*60;return h,(m-n)/np.maximum(m,1e-6),m
