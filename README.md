# 🧠 Interaktiv 3D-Hjärna – AI100p Kapitel 6.2

En interaktiv 3D-hjärna byggd med Three.js för GitHub Pages.  
Klicka på hjärndelar för att lära dig om deras funktion och koppling till AI.

---

## 📁 Projektstruktur

```
brain-interactive/
├── index.html               ← Öppna denna
├── style.css                ← All styling
├── main.js                  ← Three.js-logik
├── data/
│   └── brain_regions.json   ← Hjärndata (redigera här!)
├── models/
│   └── brain.glb            ← (Valfritt) Extern 3D-modell
└── README.md                ← Den här filen
```

---

## 🚀 Publicera på GitHub Pages

### Steg 1 – Skapa ett GitHub-repo
1. Gå till [github.com](https://github.com) och logga in
2. Klicka **New repository**
3. Ge det ett namn, t.ex. `brain-interactive`
4. Välj **Public**
5. Klicka **Create repository**

### Steg 2 – Ladda upp filerna
**Alternativ A – Via webbläsaren (enklast):**
1. Klicka **uploading an existing file** på reposidan
2. Dra och släpp ALLA filer och mappar
3. Klicka **Commit changes**

**Alternativ B – Via Git (om du har det installerat):**
```bash
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/DITT_ANVÄNDARNAMN/brain-interactive.git
git push -u origin main
```

### Steg 3 – Aktivera GitHub Pages
1. Gå till **Settings** i ditt repo
2. Klicka **Pages** i vänstermenyn
3. Under **Source**, välj **Deploy from a branch**
4. Välj **main** och **/root** (eller **/ (root)**)
5. Klicka **Save**
6. Vänta 1-2 minuter
7. Din sida är live på: `https://DITT_ANVÄNDARNAMN.github.io/brain-interactive/`

---

## 🎨 Ladda ner en 3D-hjärnmodell (valfritt)

Utan en extern modell används den inbyggda procedurellt genererade hjärnan.
Med en riktig modell ser det mycket bättre ut!

### Sketchfab (rekommenderat)
1. Gå till [sketchfab.com](https://sketchfab.com)
2. Sök efter: `human brain` eller `brain anatomy`
3. Filtrera på **Downloadable** och **Free**
4. Bra alternativ att söka på:
   - "Brain lobes anatomy"
   - "Human brain 3D scan"
   - "Brain medical model"
5. Ladda ner i **GLB** eller **GLTF**-format
6. Om du får GLTF (en mapp), konvertera till GLB (se nedan)
7. Döp filen till `brain.glb` och lägg den i `models/`-mappen

### Konvertera GLTF → GLB (om nödvändigt)
**Online (enklast):**
- Gå till [gltf.report](https://gltf.report/)
- Ladda upp din GLTF-fil
- Klicka **Export** → **GLB**

**Via kommandoraden (om du har Node.js):**
```bash
npm install -g gltf-pipeline
gltf-pipeline -i din-modell.gltf -o brain.glb
```

### Andra gratis källor
- [NIH 3D Print Exchange](https://3d.nih.gov/) – söka "brain"
- [Thingiverse](https://www.thingiverse.com/) – söka "brain anatomy"

---

## 🔧 Koppla mesh-namn till hjärnregioner

Om din modell har mesh-delar med namn behöver du koppla dem till JSON-datan.

Öppna `main.js` och hitta funktionen `guessRegionKey()`:

```javascript
function guessRegionKey(meshName) {
  const n = meshName.toLowerCase();
  if (n.includes('frontal')) return 'frontalloben';
  if (n.includes('hippocampus')) return 'hippocampus';
  // Lägg till fler här...
  return null;
}
```

**Så här gör du:**
1. Öppna webbläsarens konsol (F12)
2. Titta efter utskrifter med mesh-namn
3. Lägg till `console.log(child.name)` inuti `model.traverse()` i `tryLoadGLTF()`
4. Kopiera namnen och lägg till dem i `guessRegionKey()`

---

## ✏️ Redigera hjärndata

Öppna `data/brain_regions.json` för att ändra namn, beskrivningar och färger:

```json
{
  "hippocampus": {
    "name": "Hippocampus – Minnesbildaren",
    "emoji": "🐠",
    "color": "#A29BFE",
    "description": "Hippocampus omvandlar korttidsminnen till långtidsminnen...",
    "aiConnection": "💡 AI-koppling: ...",
    "facts": ["Formad som en sjöhäst", "Minnekonsolidering sker under sömn"]
  }
}
```

**Nyckeln** (t.ex. `"hippocampus"`) måste matcha det du returnerar i `guessRegionKey()`.

---

## 🐛 Felsökning

**Sidan laddas men är svart:**
- Kontrollera att `main.js` och `style.css` finns i samma mapp som `index.html`

**3D-modellen syns inte:**
- Kontrollera att `brain.glb` ligger i `models/`-mappen
- Öppna konsolen (F12) och se om det finns felmeddelanden

**Klicket registreras inte:**
- Se till att mesh-namnen matchas i `guessRegionKey()`

**GitHub Pages 404:**
- Kontrollera att filen heter exakt `index.html` (inte `Index.html`)
- Vänta 1-2 minuter efter att du aktiverat Pages

---

## 📖 Teknik som används

| Teknik | Version | Syfte |
|--------|---------|-------|
| Three.js | 0.165 | 3D-rendering |
| OrbitControls | (ingår) | Rotera/zooma |
| GLTFLoader | (ingår) | Ladda 3D-modell |
| Vanilla JS | ES2022 | All logik |
| CSS3 | — | Styling + animationer |

Allt laddas via CDN – ingen bygprocess behövs!
