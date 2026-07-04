# 🧺 Mamkine nákupy

Súkromná rodinná appka na plánovanie jedál a nákupov. Mobile-first, beží na
Next.js + Postgres, nasadzuje sa na Vercel.

## Funkcie

- **Kalendár jedál** – mesačný prehľad so swipe medzi mesiacmi, detail dňa,
  zmena dátumu či zrušenie naplánovaného jedla.
- **Pridanie receptu** z vloženého textu, z linku na webovú stránku
  (číta štruktúrované dáta `schema.org/Recipe`) alebo z TikTok videa
  (stiahne popis videa cez oEmbed; suroviny a postup sa doplnia ručne,
  odkaz na video ostáva pri recepte). Appka navrhne počet porcií a najbližší
  voľný deň v kalendári.
- **Nákupný zoznam** – suroviny z receptov sa pridávajú automaticky
  (duplicity sa zlúčia a množstvá sčítajú), checkboxy, „Vybrať všetko“,
  „Potvrdiť nákup“, „Označiť všetko ako kúpené“, sekcia Kúpené.
- **Porovnanie cien** Lidl / Kaufland / Tesco – orientačný cenník spravuje
  admin (Nastavenia → Cenník obchodov); pri každej cene sa zobrazuje dátum
  poslednej aktualizácie. Live scraping e-shopov je zámerne vynechaný
  (krehké a nespoľahlivé) – rozhranie `src/lib/priceLookup.ts` je ale
  pripravené na napojenie ďalšieho zdroja dát, vrátane cron endpointu
  `/api/cron/prices`.
- **Štatistiky** – rebríček najčastejšie kupovaných surovín s grafom
  a filtrom obdobia (mesiac / rok / vždy).
- **Účty a bezpečnosť** – žiadna verejná registrácia; účty vytvára admin.
  Heslá sú bcrypt hashe, session v httpOnly cookies (NextAuth, CSRF ochrana),
  login má rate limiting podľa IP aj emailu (max 5 neúspešných pokusov /
  15 min, potom dočasný lockout) a neúspešné pokusy sa logujú do DB.
- Svetlý aj tmavý režim (prepínač v Nastaveniach).

## Tech stack

Next.js 14 (App Router) · TypeScript · Tailwind CSS · Prisma · Postgres
(Vercel Postgres / Neon) · NextAuth (Credentials)

## Lokálne spustenie

1. **Závislosti**

   ```bash
   npm install
   ```

2. **Environment premenné** – skopíruj `.env.example` do `.env` a vyplň:

   ```bash
   cp .env.example .env
   # DATABASE_URL   – connection string na Postgres
   # NEXTAUTH_SECRET – vygeneruj: openssl rand -base64 32
   # NEXTAUTH_URL   – http://localhost:3000
   ```

3. **Databáza + seed admin účtu**

   ```bash
   npx prisma db push     # vytvorí tabuľky
   npx prisma db seed     # vytvorí admin účet
   ```

   Seed vytvorí admina `lalatobis833@gmail.com` s heslom `Heslo12345`
   (uloženým ako bcrypt hash). **Po prvom prihlásení si heslo hneď zmeň
   v Nastaveniach.** Defaulty sa dajú prepísať premennými
   `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`.

4. **Spustenie**

   ```bash
   npm run dev
   ```

   Appka beží na <http://localhost:3000>.

## Nasadenie na Vercel

1. Vytvor Postgres databázu (Vercel Postgres alebo [Neon](https://neon.tech))
   a skopíruj si connection string (ideálne „pooled“ variant).
2. Importuj tento repozitár do Vercelu (framework preset: Next.js – funguje
   bez ďalších úprav, build spúšťa `prisma generate && next build`).
3. V **Settings → Environment Variables** nastav:
   - `DATABASE_URL` – connection string z kroku 1
   - `NEXTAUTH_SECRET` – `openssl rand -base64 32`
   - `NEXTAUTH_URL` – `https://tvoja-appka.vercel.app`
   - voliteľne `CRON_SECRET` – ak budeš používať `/api/cron/prices`
4. Deployni (`vercel deploy` alebo push do repa).
5. **Inicializuj DB a seed** – jednorazovo z lokálneho stroja s produkčným
   `DATABASE_URL`:

   ```bash
   DATABASE_URL="postgres://..." npx prisma db push
   DATABASE_URL="postgres://..." npx prisma db seed
   ```

6. Prihlás sa ako admin, zmeň si heslo a v Nastaveniach vytvor účty pre
   zvyšok rodiny.

## Bezpečnostné poznámky

- `.env` je v `.gitignore` – žiadne secrets sa necommitujú.
- Registrácia neexistuje; nové účty vytvára výlučne admin v Nastaveniach.
- Neúspešné prihlásenia (email, IP, čas) nájdeš v tabuľke `LoginAttempt`.
- Ceny v porovnaní sú orientačné – vždy sa zobrazuje `updatedAt` poslednej
  aktualizácie.
