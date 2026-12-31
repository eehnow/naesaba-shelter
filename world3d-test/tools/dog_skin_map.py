# -*- coding: utf-8 -*-
"""내사바 강아지 165마리 3D 스킨 매핑 생성기 (테스트 페이지용).
입력: Supabase dogs 테이블 읽기 전용 JSON (id,name,room_id,memo).
출력: world3d-test/js/data/dog-skins.js + 상세 표 텍스트.
규칙: 메모(견종+털색) -> 몸 type + PetCoats 무늬 coat + 색에 맞춘 seed.
"""
import json, sys, re, collections

# ---------- JS hash/rng 복제 (pet-coats.js 와 동일) ----------
def fnv(s):
    h = 2166136261
    for ch in str(s):
        h ^= ord(ch) & 0xffff
        h = (h * 16777619) & 0xffffffff
    return h

def rng(seed):
    s = (seed & 0xffffffff) or 1
    def nxt():
        nonlocal s
        s = (s + 0x6D2B79F5) & 0xffffffff
        t = ((s ^ (s >> 15)) * (1 | s)) & 0xffffffff
        im = ((t ^ (t >> 7)) * (61 | t)) & 0xffffffff
        t = ((((t + im) & 0xffffffff) ^ t)) & 0xffffffff
        return ((t ^ (t >> 14)) & 0xffffffff) / 4294967296.0
    return nxt

def second_draw_index(coat_id, seed, n):
    r = rng(fnv(f"{coat_id}|{seed}"))
    r()            # uSeed
    v = r()        # BOOK 안 첫 one(r, a)
    return int(v * n) % n

def find_seed(name, room, coat_id, allowed, target):
    base = fnv(f"{name}|{room}") & 0xffffffff
    if not allowed:
        return base
    idx = allowed.index(target) if target in allowed else 0
    for k in range(200000):
        s = (base + k) & 0xffffffff
        if second_draw_index(coat_id, s, len(allowed)) == idx:
            return s
    return base

# ---------- PetCoats LIST/MIX 색 배열 (world3d-test/js/pet-coats.js 기준) ----------
MIX = {
 'original': None, 'badook': ['black','black','brown','tan','red'], 'tricolor': ['tan','red'],
 'blacktan': ['black','black','choco'], 'bicolor': ['black','tan','red','brown','grey'],
 'brindle': ['tan','fawn','honey'], 'saddle': ['tan','honey','fawn'], 'sable': ['tan','fawn','wolf'],
 'merle': ['blue','red'], 'dots': ['black','brown'], 'urajiro': ['tan','red','black','gold'],
 'solid': ['cream','black','gold','choco','white'],
}
ALLOWED = {
 'golden_retriever': {'original': None, 'solid': ['ivory','cream','gold','honey','red','lemon']},
 'husky_malamute': {'original': None, 'husky': ['black','charcoal','grey','rust','wolf','tanDeep'], 'solid': ['white']},
 'pyrenees_chow': {'original': None, 'solid': ['white','cream','red','ivory','rust'], 'badger': ['wolf','grey','lemon','fawn']},
 'poodle': {'original': None, 'solid': ['white','cream','honey','red','choco','black','silver','grey'], 'parti': ['black','brown','honey'], 'blacktan': ['black','choco']},
 'pome_spitz': {'original': None, 'solid': ['orange','white','cream','black','choco','honey'], 'sable': ['orange','sand','gold'], 'blacktan': ['black','choco'], 'parti': ['orange','black'], 'merle': ['blue']},
 'papillon': {'original': None, 'butterfly': ['black','black','red','brown','lemon','rust']},
 'welsh_corgi': {'original': None, 'bicolor': ['red','tan','gold','honey'], 'tricolor': ['tan','red'], 'sable': ['red','fawn'], 'merle': ['blue']},
 'dachshund': {'original': None, 'blacktan': ['black','choco','liver'], 'solid': ['red','cream','rust']},
 'maltese': {'original': None, 'solid': ['white','milk','ivory'], 'ears': ['lemon','cream','honey']},
 'bichon': {'original': None, 'solid': ['white','milk','cream'], 'ears': ['cream','lemon','fawn']},
 'cat_chubby': {'original': None, 'calico': None, 'tortie': None, 'mackerel': ['silver','brown','orange','grey'], 'classic': ['silver','brown','orange'], 'tuxedo': ['black','black','blue'], 'cow': ['black','orange','grey'], 'point': ['ivory','milk'], 'van': ['orange','black'], 'solid': ['white','black','blue','cream']},
}
for t in ['mix_small','mix_small_prick','mix_med_floppy','mix_med_semiprick','mix_med_prick','mix_large_floppy']:
    ALLOWED[t] = MIX

def allowed_for(t, c):
    d = ALLOWED.get(t, MIX)
    return d.get(c, None)

COLOR_WORDS = ['하얀색','크림색','연갈색','황갈색','검은색','갈색','회색','치즈','고등어','삼색','턱시도','점박이','호피']

def color_flags(m):
    f = {w: (w in m) for w in COLOR_WORDS}
    # '갈색'은 '연갈색'·'황갈색' 안에도 들어가므로 따로 판정
    f['갈색'] = ('갈색' in m.replace('연갈색','').replace('황갈색',''))
    return f

def pick_breed(m, name, room):
    s = m or ''
    if '골든' in s or '리트리버' in s: return 'golden_retriever'
    if '허스키' in s: return 'husky_malamute'
    if '차우차우' in s: return 'chow'
    if '아나톨리안' in s or '셰퍼드' in s: return 'shepherd'
    if '푸들' in s: return 'poodle'
    if '빠삐용' in s or '파피용' in s: return 'papillon'
    if '웰시코기' in s or '코기' in s: return 'welsh_corgi'
    if '치와와' in s: return 'chihuahua'
    if '테리어' in s: return 'terrier'
    if '래브라도' in s or '라브라도' in s: return 'labrador'
    if '보더콜리' in s: return 'border_collie'
    if '퍼그' in s: return 'pug'
    if '스피츠' in s: return 'spitz'
    if '진도' in s: return 'jindo'
    if room == 'cat' or '코숏' in s or '고양' in s or any(w in (name or '') for w in ['냥']):
        return 'cat'
    return None

def choose(breed, memo, name, room):
    """-> (type, coat, target_color, matched, note, breed_label)"""
    s = memo or ''
    f = color_flags(s)
    white = f['하얀색']; cream = f['크림색']; ltan = f['연갈색']; tan = f['황갈색']; black = f['검은색']; brown = f['갈색']; grey = f['회색']
    if breed == 'cat':
        if f['턱시도']: return ('cat_chubby','tuxedo',None,'exact','턱시도',breed)
        if f['삼색']: return ('cat_chubby','calico',None,'exact','삼색',breed)
        if f['고등어'] and '줄무늬' in s: return ('cat_chubby','mackerel','brown','exact','고등어 줄무늬',breed)
        if grey and '줄무늬' in s: return ('cat_chubby','mackerel','grey','exact','회색 줄무늬',breed)
        if f['치즈']: return ('cat_chubby','mackerel','orange','exact','치즈 태비',breed)
        if f['점박이']:
            return ('cat_chubby','cow','black' if black else 'orange','exact','점박이',breed)
        if f['호피'] or f['고등어']: return ('cat_chubby','mackerel','brown','exact','고등어',breed)
        return ('cat_chubby','original',None,'fallback','고양이 무늬 정보 없음',breed)
    if breed == 'golden_retriever':
        tgt = 'cream' if (cream or white) else ('honey' if (tan or ltan) else ('red' if black else 'gold'))
        return ('golden_retriever','solid',tgt,'exact','골든 리트리버',breed)
    if breed == 'husky_malamute':
        if white and not (black or grey or tan or brown): return ('husky_malamute','solid','white','exact','화이트 허스키',breed)
        if black: tgt = 'black'
        elif grey: tgt = 'grey'
        elif brown or tan or ltan: tgt = 'rust' if brown else 'tanDeep'
        else: tgt = 'grey'
        return ('husky_malamute','husky',tgt,'exact','허스키',breed)
    if breed in ('chow','shepherd'):
        if (white or cream) and not (black or brown or tan): tgt = 'white' if white else 'cream'; return ('pyrenees_chow','solid',tgt,'exact','차우차우/셰퍼드',breed)
        if black or grey: return ('pyrenees_chow','badger','wolf','exact','차우차우/셰퍼드(검정 계열은 회색 계열로 근사)',breed)
        return ('pyrenees_chow','solid','rust','exact','차우차우/셰퍼드(갈색 계열)',breed)
    if breed == 'poodle':
        tgt = 'choco' if (brown or ltan) else ('cream' if cream else 'white' if white else ('honey' if tan else 'choco'))
        return ('poodle','solid',tgt,'exact','푸들',breed)
    if breed == 'papillon':
        tgt = 'brown' if brown else ('red' if tan else ('black' if black or grey else ('lemon' if (white or cream) else 'brown')))
        return ('papillon','butterfly',tgt,'exact','빠삐용',breed)
    if breed == 'welsh_corgi':
        if f['삼색']: return ('welsh_corgi','tricolor','tan','exact','웰시코기',breed)
        return ('welsh_corgi','bicolor','red','exact','웰시코기',breed)
    if breed == 'chihuahua':
        if f['점박이']: return ('mix_small','dots','black' if black else 'brown','exact','치와와 믹스',breed)
        if tan or black: return ('mix_small','blacktan','black','exact','치와와 믹스',breed)
        return ('mix_small','solid','cream','exact','치와와 믹스',breed)
    if breed == 'terrier':
        if f['점박이']: return ('mix_small_prick','dots','brown' if (brown or tan) else 'black','exact','테리어 믹스',breed)
        if black or grey: return ('mix_small_prick','bicolor','grey','exact','테리어 믹스',breed)
        if white or cream or ltan: return ('mix_small_prick','solid','cream' if (cream or ltan) else 'white','exact','테리어 믹스',breed)
        if tan or brown: return ('mix_small_prick','bicolor','brown' if brown else 'tan','exact','테리어 믹스',breed)
        return ('mix_small_prick','solid','cream','exact','테리어 믹스',breed)
    if breed == 'labrador':
        if f['점박이']: return ('mix_large_floppy','dots','brown' if brown else 'black','exact','래브라도 믹스',breed)
        if black: return ('mix_large_floppy','solid','black','exact','래브라도 믹스',breed)
        if brown: return ('mix_large_floppy','solid','choco','exact','래브라도 믹스',breed)
        if grey: return ('mix_large_floppy','bicolor','grey','exact','래브라도 믹스',breed)
        if tan: return ('mix_large_floppy','solid','gold','exact','래브라도 믹스',breed)
        return ('mix_large_floppy','solid','cream' if cream else 'white','exact','래브라도 믹스',breed)
    if breed == 'border_collie':
        return ('mix_med_semiprick','bicolor','brown' if brown else 'black','exact','보더콜리 믹스',breed)
    if breed == 'pug':
        if black: return ('mix_small','blacktan','black','exact','퍼그 믹스',breed)
        return ('mix_small','solid','gold','exact','퍼그 믹스',breed)
    if breed == 'spitz':
        if white and not (tan or brown or black): return ('pome_spitz','solid','white','exact','스피츠 믹스',breed)
        if cream and not (tan or brown or black): return ('pome_spitz','solid','cream','exact','스피츠 믹스',breed)
        if black or grey: return ('pome_spitz','solid','black','exact','스피츠 믹스',breed)
        if brown or tan: return ('pome_spitz','sable','orange','exact','스피츠 믹스',breed)
        return ('pome_spitz','solid','cream','exact','스피츠 믹스',breed)
    if breed == 'jindo':
        if f['호피']: return ('mix_med_prick','brindle','tan','exact','호피 진도 믹스',breed)
        if (white or cream or ltan) and not (black or brown or tan): return ('mix_med_prick','solid','cream' if (cream or ltan) else 'white','exact','진도 믹스',breed)
        if black and white: return ('mix_med_prick','bicolor','black','exact','진도 믹스',breed)
        if black and grey: return ('mix_med_prick','bicolor','grey','exact','진도 믹스',breed)
        if black and brown: return ('mix_med_prick','blacktan','black','exact','진도 믹스',breed)
        if black and (tan or ltan): return ('mix_med_prick','sable','fawn','exact','진도 믹스',breed)
        if black: return ('mix_med_prick','urajiro','black','exact','진도 믹스',breed)
        if (tan or ltan) and white: return ('mix_med_prick','urajiro','tan','exact','진도 믹스',breed)
        if brown and white: return ('mix_med_prick','bicolor','brown','exact','진도 믹스',breed)
        if tan or ltan or brown: return ('mix_med_prick','urajiro','tan','exact','진도 믹스',breed)
        if white or cream: return ('mix_med_prick','solid','cream' if (cream or ltan) else 'white','exact','진도 믹스',breed)
        return ('mix_med_prick','urajiro','tan','exact','진도 믹스',breed)
    # ---- 애매하거나 없는 견종: 가장 비슷한 기본 믹스로 대체 ----
    # 색 정보라도 있으면 색에 맞는 무늬를 고른다. 아예 없으면 중형 믹스 원래 무늬.
    if not any(f.values()) and '작은' not in s and '큰' not in s:
        return ('mix_med_floppy','original',None,'fallback','견종·털색 정보 없음 → 기본 믹스',None)
    if '작은' in s and not any(f.values()):
        return ('mix_small','original',None,'fallback','크기만 있음 → 작은 믹스 기본',None)
    if '큰' in s and not any(f.values()):
        return ('mix_large_floppy','original',None,'fallback','크기만 있음 → 큰 믹스 기본',None)
    t = 'mix_small' if ('작은' in s) else 'mix_med_floppy'
    if f['점박이']: return (t,'dots','brown' if (brown or tan) else 'black','fallback','견종 미상 · 점박이 → 기본 믹스',None)
    if f['호피']: return (t,'brindle','tan','fallback','견종 미상 · 호피 → 기본 믹스',None)
    if f['삼색']: return (t,'tricolor','tan','fallback','견종 미상 · 삼색 → 기본 믹스',None)
    if black and white: return (t,'bicolor','black','fallback','견종 미상 · 검정+흰색 → 기본 믹스',None)
    if black and grey: return (t,'bicolor','grey','fallback','견종 미상 · 검정+회색 → 기본 믹스',None)
    if black and brown: return (t,'blacktan','black','fallback','견종 미상 · 검정+갈색 → 기본 믹스',None)
    if tan and black: return (t,'sable','fawn','fallback','견종 미상 · 황갈+검정 → 기본 믹스',None)
    if brown and white: return (t,'bicolor','brown','fallback','견종 미상 · 갈색+흰색 → 기본 믹스',None)
    if (tan or ltan) and white: return (t,'urajiro','tan','fallback','견종 미상 · 황갈+흰색 → 기본 믹스',None)
    if white or cream: return (t,'solid','cream' if (cream or ltan) else 'white','fallback','견종 미상 · 흰색/크림 → 기본 믹스',None)
    if grey or black: return (t,'bicolor','grey' if grey else 'black','fallback','견종 미상 · 회색/검정 → 기본 믹스',None)
    if brown: return (t,'solid','choco','fallback','견종 미상 · 갈색 → 기본 믹스',None)
    if tan: return (t,'sable','fawn','fallback','견종 미상 · 황갈 → 기본 믹스',None)
    return (t,'original',None,'fallback','견종 미상 → 기본 믹스',None)

def main():
    dogs = json.load(open(sys.argv[1], encoding='utf-8'))
    rows = []
    for d in dogs:
        name = d.get('name') or ''; room = d.get('room_id') or ''; memo = (d.get('memo') or '').strip()
        breed = pick_breed(memo, name, room)
        typ, coat, target, matched, note, bl = choose(breed, memo, name, room)
        if name == '세모':   # 기존 게임 규칙(세모=골든 리트리버 크림 화이트)을 우선 유지
            typ, coat, target, matched, note, bl = ('golden_retriever','solid','cream','exact','기존 게임 규칙(세모=골든 리트리버) 유지', 'golden_retriever')
        allowed = allowed_for(typ, coat)
        if allowed is None:
            seed = fnv(f"{name}|{room}")
        else:
            seed = find_seed(name, room, coat, allowed, target)
        skin = f"{typ}:{coat}"
        rows.append({'id': d.get('id',''), 'name': name, 'room': room, 'memo': memo, 'breed': bl, 'type': typ, 'coat': coat, 'seed': seed, 'skin': skin, 'matched': matched, 'note': note, 'target': target or ''})
    print('total', len(rows), collections.Counter(r['matched'] for r in rows))
    print(collections.Counter(r['skin'] for r in rows).most_common())
    for r in rows[:8]: print(r)
    json.dump(rows, open(sys.argv[2], 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

if __name__ == '__main__':
    main()
