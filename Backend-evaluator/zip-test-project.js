import AdmZip from 'adm-zip';
import path from 'path';
import fs from 'fs';

const zip = new AdmZip();
const sourceDir = './test-projects/python-fastapi';
const outputFile = './test-projects/python-fastapi.zip';

try {
    if (!fs.existsSync(sourceDir)) {
        console.error('Source directory does not exist.');
        process.exit(1);
    }

    zip.addLocalFolder(sourceDir);
    zip.writeZip(outputFile);
    console.log(`Successfully created: ${outputFile}`);
} catch (error) {
    console.error(`Error zipping folder: ${error.message}`);
}
