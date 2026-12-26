# SharePlate

SharePlate connects food donors, NGOs, and volunteers to coordinate food donations and requests.

## Project structure

- `Backend/` — Express API and MongoDB models
- `Frontend/` — React and Vite web app
- `docs/` — project diagrams

## Requirements

- Node.js and npm
- MongoDB (local or hosted)

## Local setup

### Backend

```bash
cd Backend
npm install
```

Copy `Backend/.env.example` to `Backend/.env` and set the values for your environment. Set `MONGO_URI`, a strong `JWT_SECRET`, and the admin credentials you want to use. Then start the API:

```bash
npm run dev
```

### Frontend

In another terminal:

```bash
cd Frontend
npm install
```

Copy `Frontend/.env.example` to `Frontend/.env.local` and set `VITE_API_BASE_URL` to the backend API URL. Start the web app:

```bash
npm run dev
```

## Scripts

- Backend: `npm run dev`, `npm start`
- Frontend: `npm run dev`, `npm run build`, `npm run lint`, `npm run preview`

Keep real environment files and credentials out of version control. The example files contain placeholders for local setup.
