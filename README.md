# Chandan Kumar Das — personal journal

Ek responsive personal website: daily journal, blog notes, photo journal, video links, about aur contact. Static HTML/CSS/JavaScript hai—koi package install ya server zaroori nahi. Free GitHub Pages par host hoti hai.

**Live site:** https://chandandiji.github.io/chandankumardas/

## Website par roz naya panna kaise jodein

1. GitHub par `public/content.js` kholein.
2. ✏️ Edit par click karein.
3. `journal` list ke andar naya entry, comma ke saath, sabse upar add karein:

```js
{
  date: "27 DEC 2026",
  category: "Diary",
  title: "Aaj ka khayal",
  excerpt: "Aaj maine kuch naya seekha...",
  readTime: "2 MIN READ"
},
```

4. Commit changes karein. GitHub Pages aam taur par kuch minute mein site update kar deta hai.

Categories apne hisaab se rakhein, jaise `Diary`, `Blog`, `Seekh` ya `Safar`. Journal search aur category filters khud update ho jaate hain.

## Photos aur videos

`photos` list mein item add karein:

```js
{ image: "https://example.com/photo.jpg", caption: "Ek yaadgaar din", alt: "Doston ke saath ek din", url: "https://example.com/photo-album" },
```

Aap image ko repository mein bhi rakh sakte hain: GitHub par `public/photos` folder banakar photo upload karein, phir `image: "photos/meri-photo.jpg"` likhein.

YouTube/Vimeo link share karne ke liye `videos` list mein item add karein:

```js
{ title: "Mera video", description: "Is video ke baare mein chhoti si baat", date: "27 DEC 2026", source: "YOUTUBE", url: "https://youtu.be/VIDEO_ID" },
```

## Apni details set karein

`public/content.js` mein `email` ko apne email se badlein. Is file mein Instagram/YouTube profile links ke liye `social` fields bhi hain. `public/index.html` mein about section ka text aur page description apne baare mein likh kar badal sakte hain.

## GitHub Pages

Repository Settings → Pages → Build and deployment mein **GitHub Actions** select karein. `.github/workflows/pages.yml` har `main` push ke baad site publish karti hai.

**Privacy:** Ye website public hai. Yahan likhe posts, photos aur links internet par sabko dikh sakte hain; ghar ka pata, private details ya share nahi karna chahte content mat daalein.
