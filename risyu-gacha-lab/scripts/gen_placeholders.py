# 仮パーツ画像(64x96, 透過PNG)を生成。正式素材は public/parts/<id>.png を差し替えるか imageUrl を変更するだけ。
from PIL import Image, ImageDraw
CATS = ["front_hair","back_hair","eyes","cheek","top","bottom","shoes","hair_acc","acc","onepiece","hair_acc","onepiece","acc","mouth","top","bottom","shoes","acc","back_hair","acc"]
PAL = {"strawberry":("#F58BA9","#FFFFFF"),"winter":("#9CC3F5","#FFFFFF"),"fantasy":("#B79BEA","#FFE27A"),"classical":("#D9A66B","#7A3B3B")}
def mk(cat, i, main, acc):
    im = Image.new("RGBA",(64,96),(0,0,0,0)); d = ImageDraw.Draw(im)
    if cat=="front_hair": d.ellipse((11,9,51,30),fill=main); d.rectangle((13,20,49,25),fill=main)
    elif cat=="back_hair":
        d.ellipse((6,6,56,60),fill=main)
        if i==18: d.ellipse((1,30,12,64),fill=main); d.ellipse((52,30,63,64),fill=main)
    elif cat=="eyes": d.rectangle((23,31,26,36),fill="#3B2540"); d.rectangle((37,31,40,36),fill="#3B2540"); d.point((23,31),fill="#fff"); d.point((37,31),fill="#fff")
    elif cat=="cheek": d.rectangle((19,38,22,40),fill="#FF9DB8"); d.rectangle((41,38,44,40),fill="#FF9DB8")
    elif cat=="mouth": d.rectangle((30,42,33,42),fill="#C2527F"); d.point((31,43),fill="#C2527F"); d.point((32,43),fill="#C2527F")
    elif cat=="top": d.rectangle((24,53,40,62),fill=main); d.rectangle((24,60,40,61),fill=acc)
    elif cat=="bottom": d.polygon([(23,62),(41,62),(44,72),(20,72)],fill=main); d.line((22,70,42,70),fill=acc)
    elif cat=="onepiece": d.polygon([(24,53),(40,53),(40,62),(46,74),(18,74),(24,62)],fill=main); d.rectangle((24,61,40,62),fill=acc)
    elif cat=="shoes": d.rectangle((21,83,30,88),fill=main); d.rectangle((34,83,45,88),fill=main)
    elif cat=="hair_acc":
        x = 38 if i%2 else 14
        if i==10: d.polygon([(22,6),(26,0),(30,6),(34,0),(38,6),(42,0),(42,10),(22,10)],fill=acc)
        else: d.polygon([(x,9),(x+5,6),(x+5,14)],fill=acc); d.polygon([(x+10,9),(x+5,6),(x+5,14)],fill=acc); d.rectangle((x+4,8,x+6,11),fill=main)
    elif cat=="acc":
        if i==8: d.rectangle((29,51,35,52),fill=acc); d.polygon([(32,57),(29,53),(35,53)],fill=main)
        elif i==12: d.line((48,58,56,48),fill=acc,width=1); d.ellipse((53,44,59,50),fill=main)
        elif i==17: d.rectangle((41,64,50,72),fill=main); d.rectangle((41,64,50,65),fill=acc)
        else: d.ellipse((2,40,14,60),fill=acc); d.ellipse((50,40,62,60),fill="#fff"); d.ellipse((6,46,14,64),fill=main)
    return im
for t,(m,a) in PAL.items():
    for i,c in enumerate(CATS): mk(c,i,m,a).save(f"public/parts/{t}-{i}.png")
S = {"starter-eyes":("eyes",0,"#3B2540","#fff"),"starter-mouth":("mouth",13,"#000","#000"),"starter-front":("front_hair",0,"#8A5A44","#fff"),"starter-back":("back_hair",1,"#8A5A44","#fff")}
for k,(c,i,m,a) in S.items(): mk(c,i,m,a).save(f"public/parts/{k}.png")
