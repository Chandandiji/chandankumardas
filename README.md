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

## Followers se kahani/photo lena aur Admin Dashboard

Website ke `send.html` page par followers apna naam, kahani aur optional photo bhej sakte hain. Photo limit 5 MB hai. Har submission pehle private rehti hai; `admin.html` dashboard mein login karke aap use approve, reject ya delete kar sakte hain. Approve karne par submitter ka naam, kahani aur photo public website ke Community section mein dikhte hain.

Dashboard mein **Blog** se journal entry likh/edit/publish karein aur **Photos** se image upload/publish karein. Supabase connect hone ke baad Journal aur Photos ke published items isi dashboard se manage hote hain; `content.js` mein badlav karne ki zaroorat nahi. Existing video links aur contact/social details ab bhi `public/content.js` mein edit hote hain.

### Ek baar Supabase setup

1. Supabase par project banayein, phir **SQL Editor** mein `supabase/schema.sql` ka poora SQL run karein.
2. **Authentication → Users** se apne liye user banayein. Public sign-up band rakhein; sirf aapka account admin hona chahiye.
3. SQL Editor mein apna login email daal kar admin access dein:

   ```sql
   insert into public.admin_users (user_id)
   select id from auth.users where email = 'YOUR-LOGIN-EMAIL'
   on conflict do nothing;
   ```

   Query se ek row add hui hai, yeh confirm karein. Agar koi row nahi aayi, pehle wahi email wala Auth user banayein.

4. Supabase **Project Settings → API** se Project URL aur public **anon/publishable key** lekar `supabase-config.js` aur `public/supabase-config.js` dono mein `url` aur `anonKey` bhar dein. Dono copies ek jaisi honi chahiye. In files mein kabhi Supabase ki private/secret key na daalein. Browser mein public key dikhna normal hai—database ki security RLS policies se aati hai.
5. Changes GitHub par commit/push karein aur Pages deployment successful hone dein. Admin login: `https://chandandiji.github.io/chandankumardas/admin.html`; follower form: `https://chandandiji.github.io/chandankumardas/send.html`.

Pending/rejected submissions ki photos private storage mein rehti hain. Approval par photo public site storage mein copy hoti hai. Public submission form ko internet par koi bhi access kar sakta hai; approval se pehle content public nahi hota. Is starter setup mein CAPTCHA/rate limiting configured nahi hai, isliye form ko public karne se pehle spam protection add karein aur Supabase storage/database usage monitor karein.

## GitHub Pages

Repository Settings → Pages → Build and deployment mein **GitHub Actions** select karein. `.github/workflows/pages.yml` har `main` push ke baad site publish karti hai.

**Privacy:** Ye website public hai. Yahan likhe posts, photos aur links internet par sabko dikh sakte hain; ghar ka pata, private details ya share nahi karna chahte content mat daalein.
