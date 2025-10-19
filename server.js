
const express = require('express');
const fs = require('fs').promises;
const path = require('path');

const app = express();
const port = process.env.PORT || 3000;
const dbPath = path.join(__dirname, 'db.json');

app.use(express.json({ limit: '100mb' }));
app.use(express.urlencoded({ limit: '100mb', extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// --- Database Caching and Persistence ---

let db = {}; // In-memory cache for the database
let saveTimeout = null;

// Reads the database from disk into the in-memory cache.
async function loadDatabase() {
  try {
    const data = await fs.readFile(dbPath, 'utf8');
    db = JSON.parse(data);
    console.log('Database loaded into memory.');
  } catch (error) {
    if (error.code === 'ENOENT') {
      console.log('No db.json found, initializing with default structure.');
      db = {
        students: [],
        dailyMeals: { breakfast: [], lunch: [], supper: [] },
        adminSettings: { minPaymentPercentage: 75, defaultProbationDays: 7 },
        passwords: { adminHash: '', staffHash: '' },
        lastMealDate: ''
      };
      // Immediately save the new structure
      await fs.writeFile(dbPath, JSON.stringify(db, null, 2), 'utf8');
    } else {
      console.error('Failed to load database:', error);
      process.exit(1); // Exit if we can't read the DB on start
    }
  }
}

// Schedules a save operation. Debounces multiple calls into a single write.
function scheduleSave() {
  // If a save is already scheduled, clear it
  if (saveTimeout) {
    clearTimeout(saveTimeout);
  }
  // Schedule a new save in 2 seconds
  saveTimeout = setTimeout(() => {
    fs.writeFile(dbPath, JSON.stringify(db, null, 2), 'utf8')
      .then(() => console.log('Database saved to disk.'))
      .catch(err => console.error('Error writing database to disk:', err));
  }, 2000);
}

// API endpoints
app.get('/api/data', async (req, res) => {
  try {
    const today = new Date().toDateString();

    // Check if meals need to be reset
    if (db.lastMealDate !== today) {
      console.log('Resetting daily meals for new day...');
      db.dailyMeals = { breakfast: [], lunch: [], supper: [] };
      db.students.forEach(s => {
        s.meals = { breakfast: false, lunch: false, supper: false };
      });
      db.lastMealDate = today;
      scheduleSave(); // Schedule a save for the reset state
    }

    res.json(db);
  } catch (error) {
    console.error('GET /api/data Error:', error);
    res.status(500).json({ message: 'Error reading data' });
  }
});

app.post('/api/students', (req, res) => {
  try {
    db.students = req.body;
    scheduleSave();
    res.json({ message: 'Students data saved' });
  } catch (error) {
    console.error('POST /api/students Error:', error);
    res.status(500).json({ message: 'Error saving students data' });
  }
});

app.post('/api/daily-meals', (req, res) => {
  try {
    db.dailyMeals = req.body;
    scheduleSave();
    res.json({ message: 'Daily meals data saved' });
  } catch (error) {
    console.error('POST /api/daily-meals Error:', error);
    res.status(500).json({ message: 'Error saving daily meals data' });
  }
});

app.post('/api/admin-settings', (req, res) => {
  try {
    db.adminSettings = req.body;
    scheduleSave();
    res.json({ message: 'Admin settings saved' });
  } catch (error) {
    console.error('POST /api/admin-settings Error:', error);
    res.status(500).json({ message: 'Error saving admin settings' });
  }
});

app.post('/api/passwords', (req, res) => {
  try {
    const { key, hash } = req.body;
    if (!key || !hash) {
      return res.status(400).json({ message: 'Password key and hash are required' });
    }
    db.passwords[key] = hash;
    scheduleSave();
    res.json({ message: 'Password updated' });
  } catch (error) {
    console.error('POST /api/passwords Error:', error);
    res.status(500).json({ message: 'Error updating password' });
  }
});

app.post('/api/reset-daily-meals', (req, res) => {
  try {
    const { clearProbation } = req.body;
    db.dailyMeals = { breakfast: [], lunch: [], supper: [] };
    db.students.forEach(s => {
      s.meals = { breakfast: false, lunch: false, supper: false };
      if (clearProbation) {
        s.onProbation = false;
        s.probationUntil = null;
      }
    });
    scheduleSave();
    res.json({ message: 'Daily meals reset' });
  } catch (error) {
    console.error('POST /api/reset-daily-meals Error:', error);
    res.status(500).json({ message: 'Error resetting daily meals' });
  }
});

app.post('/api/last-meal-date', (req, res) => {
  try {
    const { date } = req.body;
    db.lastMealDate = date;
    scheduleSave();
    res.json({ message: 'Last meal date updated' });
  } catch (error) {
    console.error('POST /api/last-meal-date Error:', error);
    res.status(500).json({ message: 'Error updating last meal date' });
  }
});

// Catch-all route for Single-Page Application (SPA)
// This sends the main index.html file for any GET request that doesn't match an API route or a static file.
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

loadDatabase().then(() => {
  app.listen(port, () => {
    console.log(`Server running on port ${port}`);
  });
});

// Graceful shutdown to ensure data is saved
process.on('SIGINT', () => fs.writeFile(dbPath, JSON.stringify(db, null, 2), 'utf8').finally(() => process.exit()));
