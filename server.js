// server.js (UPDATED CODE)

const express = require('express');
const multer = require('multer');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose'); // NEW: Import Mongoose

const app = express();
const PORT = 3000;

// --- 1. Database Connection (NEW SECTION) ---
// IMPORTANT: REPLACE THE ENTIRE STRING BELOW with your actual MongoDB Atlas connection string!
// Make sure to manually replace <username> and <password> with your credentials.
const DB_CONNECTION_STRING = 'mongodb+srv://edgar:1234aaaa@cluster0.pzlfhhi.mongodb.net/CareGuideApplications?retryWrites=true&w=majority';

// Connect to MongoDB Atlas
mongoose.connect(DB_CONNECTION_STRING)
    .then(() => console.log('MongoDB Atlas connected successfully!'))
    .catch(err => console.error('MongoDB connection error:', err));

// structure for applicant data
const applicantSchema = new mongoose.Schema({
    firstName: { type: String, required: true },
    lastName: { type: String, required: true },
    email: { type: String, required: true },
    phone: { type: String, required: true },
    position: { type: String, required: true },
    ssn: { type: String, required: true }, // Saved as text/string from the form
    visitation: { type: String, required: true },
    skills: { type: String, required: true },
    
    // In a real application, we would store file URLs here (e.g., S3 URLs)
    // For now, we'll track the number of files received:
    fileCount: { type: Number, default: 0 }, 

    submissionDate: { type: Date, default: Date.now }
});

const Applicant = mongoose.model('Applicant', applicantSchema);

// --- 3. Multer and Storage Configuration (EXISTING) ---
// Set up local storage for files
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir);
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        // Use field name, timestamp, and extension for unique naming
        cb(null, `${file.fieldname}-${Date.now()}-${file.originalname}`);
    }
});

// Configure Multer to handle up to 5 files
const upload = multer({ storage: storage }).array('files', 5);

// --- 4. Middleware (EXISTING) ---
app.use(cors()); // Allows your frontend (on a different port/location) to talk to the backend

// --- 5. Application Submission Endpoint (MODIFIED) ---
app.post('/submit-application', (req, res) => {
    upload(req, res, async (err) => { // Added 'async' keyword here
        if (err) {
            console.error('File Upload Error:', err);
            return res.status(500).json({ message: 'File upload failed. Please check file sizes and formats.' });
        }
        
        // 5a. Log Text Data (for debugging)
        console.log('--- Submission Received ---');
        console.log('Text Form Data:', req.body);
        
        // 5b. Log File Data (for debugging)
        const fileNames = req.files ? req.files.map(f => f.filename) : [];
        console.log('Files Saved Locally:', fileNames);

        // 5c. Save Data to MongoDB (NEW LOGIC)
        try {
            // Create a new Applicant document using the Mongoose Model
            const newApplicant = new Applicant({
                firstName: req.body.firstName,
                lastName: req.body.lastName,
                email: req.body.email,
                phone: req.body.countryCode + req.body.phone, // Combine country code and phone
                position: req.body.position,
                ssn: req.body.ssn,
                visitation: req.body.visitation,
                skills: req.body.skills,
                fileCount: fileNames.length 
            });

            // Save the document to the database
            await newApplicant.save();

            // 5d. Send Success Response
            return res.status(200).json({ 
                message: 'Application submitted successfully! Data saved to MongoDB.',
                applicantId: newApplicant._id 
            });

        } catch (dbError) {
            console.error('Database Save Error:', dbError);
            // Optionally clean up files if database save failed
            req.files.forEach(file => fs.unlinkSync(file.path)); 
            return res.status(500).json({ message: 'Database saving failed.' });
        }
    });
});

// --- 6. Start Server (EXISTING) ---
app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
    console.log('Ready to receive form submissions at POST /submit-application');
});