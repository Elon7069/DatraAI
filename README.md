# SynthGen - AI-Powered Synthetic Data Platform

A premium SaaS platform for generating privacy-safe synthetic data using SDV (Synthetic Data Vault).

## 🚀 Features

- **Upload CSV datasets** via drag-and-drop interface
- **AI-powered synthetic data generation** using GaussianCopulaSynthesizer
- **Real-time chat interface** with typing indicators
- **Data visualization** and comparison tools
- **Supabase authentication** for secure user management
- **API key management** for programmatic access
- **Download synthetic data** as CSV
- **Dark/Light mode** support
- **Responsive design** for mobile and desktop

## 🛠 Tech Stack

### Frontend
- **Next.js 15** (App Router)
- **TypeScript**
- **TailwindCSS** for styling
- **shadcn/ui** components
- **Framer Motion** for animations
- **Lucide React** icons
- **Recharts** for data visualization
- **Supabase** for authentication and storage

### Backend
- **FastAPI** (Python)
- **SDV** (Synthetic Data Vault)
- **Pandas** for data processing
- **Streamlit** (optional development UI)

## 📁 Project Structure

```
sdv/
├── frontend/           # Next.js frontend application
│   ├── app/           # App router pages
│   │   ├── page.tsx   # Landing page
│   │   ├── dashboard/ # Dashboard pages
│   │   └── api/       # API management pages
│   ├── components/    # Reusable React components
│   │   ├── ui/        # shadcn/ui components
│   │   └── dashboard/ # Dashboard-specific components
│   └── lib/           # Utility functions
│
└── backend/           # FastAPI backend + SDV model
    ├── app.py         # Streamlit UI (optional)
    └── api/           # FastAPI endpoints
```

## 🚀 Getting Started

### Prerequisites

- Node.js 18+ and npm/yarn
- Python 3.10+
- Supabase account (for auth)

### Frontend Setup

1. Navigate to the frontend directory:
```bash
cd frontend
```

2. Install dependencies:
```bash
npm install
# or
yarn install
```

3. Create `.env.local` file:
```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
NEXT_PUBLIC_API_URL=http://localhost:8000
```

4. Run the development server:
```bash
npm run dev
# or
yarn dev
```

5. Open [http://localhost:3000](http://localhost:3000)

### Backend Setup

1. Navigate to the backend directory:
```bash
cd backend
```

2. Create and activate virtual environment:
```bash
python -m venv .venv
.\.venv\Scripts\Activate.ps1  # Windows PowerShell
# or
source .venv/bin/activate      # Linux/Mac
```

3. Install dependencies:
```bash
pip install -r requirements.txt
```

4. Run the FastAPI server:
```bash
uvicorn main:app --reload --port 8000
```

5. API will be available at [http://localhost:8000](http://localhost:8000)

## 📡 API Endpoints

### POST /generate
Generate synthetic data from uploaded CSV

**Request:**
- `file`: CSV file (multipart/form-data)
- `num_rows`: Number of synthetic rows to generate

**Response:**
```json
{
  "data": [
    { "column1": "value1", "column2": "value2" },
    ...
  ],
  "metadata": {
    "rows_generated": 100,
    "columns": 5
  }
}
```

## 🎨 Features Breakdown

### Landing Page
- Hero section with gradient animations
- "How It Works" section
- Industry use cases
- Pricing tiers
- Responsive navbar

### Dashboard
- **Left Sidebar**: Navigation (New Generation, Projects, API Keys, Settings)
- **Chat Window**: Upload files and generate data with AI chat interface
- **Right Panel**: Overview, Statistics, and Comparison tabs

### Chat Interface
- Drag-and-drop file upload
- Real-time AI responses
- Typing indicators
- Data preview tables
- Download CSV functionality

### Data Visualization
- Statistical comparison between real and synthetic data
- Data quality metrics
- Distribution matching visualizations

## 🔐 Authentication

The app uses Supabase for authentication:
- Email/password signup
- OAuth providers (Google, GitHub, etc.)
- Protected routes middleware
- Session management

## 📦 Building for Production

### Frontend
```bash
cd frontend
npm run build
npm start
```

### Backend
```bash
cd backend
uvicorn main:app --host 0.0.0.0 --port 8000
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to the branch
5. Create a Pull Request

## 📄 License

This project is licensed under the MIT License.

## 🙏 Acknowledgments

- [SDV](https://github.com/sdv-dev/SDV) for synthetic data generation
- [shadcn/ui](https://ui.shadcn.com/) for beautiful components
- [Supabase](https://supabase.com/) for backend services

---

**Made with ❤️ using Next.js and SDV**
