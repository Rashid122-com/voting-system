# Deployment Guide for Voting System Fullstack App

## Overview
This repo contains:
- `frontend/` — React + Vite SPA
- `backend/` — Express API with Prisma

The app is configured to deploy on Vercel using a monorepo setup:
- `frontend` is built as a static site
- `backend` is served as a Vercel Serverless Function under `/api`

## Vercel Setup

1. Push your repo to GitHub under `Rashid122-com`.
2. In Vercel, create a new project and import the repository.
3. Configure the project settings:
   - Root directory: `/` (repository root)
   - Build command: `npm install && npm run build`
   - Output directory: `frontend/dist`

## Required Environment Variables
Set these in Vercel:

- `DATABASE_URL`
- `JWT_ACCESS_SECRET`
- `JWT_REFRESH_SECRET`
- `ALLOWED_EMAIL_DOMAIN`
- `ALLOWED_ORIGIN` (your frontend URL after deploy)
- `EMAIL_FROM`
- `SMTP_HOST`
- `SMTP_PORT`
- `SMTP_USER`
- `SMTP_PASS`
- `CLOUDINARY_CLOUD_NAME`
- `CLOUDINARY_API_KEY`
- `CLOUDINARY_API_SECRET`
- `NODE_ENV=production`

### Recommended email providers
- SendGrid
- Mailgun
- Amazon SES
- Gmail SMTP (for testing only)

### Recommended cloud image storage
- Cloudinary (configured in code)
- You can also replace this later with S3 / Azure Blob / GCS

## Local development

### Backend
```bash
cd backend
npm install
npm run dev
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

### Full repo
```bash
npm install
npm run build
```

## Notes
- The backend is serverless on Vercel and uses `serverless-http`.
- Candidate images are uploaded to Cloudinary when configured.
- Email verification requires a real SMTP account in production.
