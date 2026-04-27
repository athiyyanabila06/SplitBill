# SplitBill — Deployment Guide

Complete step-by-step instructions for deploying your Split Bill app.
No coding experience needed. Follow each step in order.

---

## What You'll Set Up

1. **GitHub** — stores your code (free)
2. **Supabase** — your database (free)
3. **Google Gemini** — AI for scanning receipts (free)
4. **Vercel** — hosts your website (free)

Total cost: **Rp 0 / month**

---

## STEP 1: Create a GitHub Account & Upload Code

1. Go to https://github.com and sign up (free)
2. Click the **+** icon → **New repository**
3. Name it `splitbill`, set to **Public**, click **Create repository**
4. On your computer, install **GitHub Desktop**: https://desktop.github.com
5. Open GitHub Desktop → **File → Clone Repository** → find `splitbill`
6. Copy all the files from this folder into the cloned folder
7. In GitHub Desktop, write a commit message like "initial" → click **Commit** → **Push**

---

## STEP 2: Set Up Supabase (Database)

1. Go to https://supabase.com → Sign up with GitHub
2. Click **New Project** → name it `splitbill` → set a strong database password → **Create project** (wait ~2 min)
3. Once ready, click **SQL Editor** in the left sidebar
4. Copy everything between the SQL comment lines in `lib/supabase.js` and paste it into the editor
5. Click **Run** — you should see "Success"
6. Go to **Project Settings → API** and copy:
   - **Project URL** → save this as `NEXT_PUBLIC_SUPABASE_URL`
   - **anon public key** → save this as `NEXT_PUBLIC_SUPABASE_ANON_KEY`

---

## STEP 3: Get a Free Gemini API Key

1. Go to https://aistudio.google.com
2. Sign in with your Google account
3. Click **Get API Key** → **Create API key**
4. Copy the key → save this as `GEMINI_API_KEY`

Free tier: 15 requests/minute, 1,500 requests/day — more than enough

---

## STEP 4: Deploy on Vercel

1. Go to https://vercel.com → Sign up with GitHub
2. Click **Add New → Project**
3. Find your `splitbill` repository → click **Import**
4. Before clicking Deploy, click **Environment Variables** and add these one by one:

   | Name | Value |
   |------|-------|
   | `NEXT_PUBLIC_SUPABASE_URL` | (from Step 2) |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | (from Step 2) |
   | `GEMINI_API_KEY` | (from Step 3) |
   | `ADMIN_PASSWORD` | (make up a strong password — this is what you type to enter Admin Mode) |

5. Click **Deploy** and wait ~2 minutes
6. Your app is live! You'll get a URL like `https://splitbill-xyz.vercel.app`

---

## STEP 5: Using Your App

### As Admin (you)
- Open your Vercel URL
- Click the **Admin** button in the top right
- Enter your `ADMIN_PASSWORD`
- You now see: Scan Bill, Add Expense, History, and the Settle button

### Sharing the Summary with others
- Just share your Vercel URL (e.g. `https://splitbill-xyz.vercel.app`)
- Others can visit it and use the **dropdown** to see their personal breakdown
- They cannot edit anything — no admin button without your password

### Monthly Settle
- Go to the Summary page as Admin
- Click **Settle All →** at the bottom
- All current bills are archived to History, balances reset to zero

---

## Troubleshooting

**"Error loading data"** → Check that your Supabase URL and anon key are correct in Vercel Environment Variables

**Scan not working** → Check that `GEMINI_API_KEY` is set correctly in Vercel

**Can't log in as admin** → Make sure `ADMIN_PASSWORD` in Vercel matches exactly what you type (case-sensitive)

**Changes not showing** → After changing environment variables in Vercel, you need to **Redeploy**:
  - Go to Vercel → your project → **Deployments** → click the 3 dots → **Redeploy**
