# Getting started with AskHabib

Delete this file in your first PR.

## 1. Tools
Already on this machine from ShopAssist: Git, GitHub CLI, Node.js, pnpm, VS Code,
Claude Code. Check in a new PowerShell window:
```powershell
git --version; gh --version; node -v; pnpm -v; claude --version
```

## 2. Free accounts and keys (no credit card, no billing account)
- Gemini API key: Google AI Studio (do NOT link a billing account to this project).
- Groq API key: console.groq.com (free plan).
- Upstash Redis: upstash.com, create a free Redis database, copy the REST URL and token.
- Vercel: vercel.com, sign up with your GitHub account (Hobby plan).
Kickoff creates `.env.example`; copy it to `.env.local` and paste the keys there.

## 3. Your CVs
Copy your CV files (PDF/DOCX) into `knowledge\source\`. They stay on your machine.

## 4. Create the repo and start
```powershell
cd C:\Workspace\Projects\AskHabib
Rename-Item claude-kit .claude
git init -b main
git config user.name  "Syed Ahasan Habib"
git config user.email "<the email you use for GitHub>"
git add .
git commit -m "chore: add agent kit and PRD"
gh repo create ask-habib --public --source . --remote origin --push
claude
```
Type `/kickoff`. After that: `/next-task` each session, `/wrap-up` before you stop.

## 5. Deploy (after the scaffold PR is merged)
In Vercel: Add New -> Project -> import `ask-habib` from GitHub -> add the same keys as
Environment Variables -> Deploy. Every PR then gets a preview link, and `main` deploys
to production.
