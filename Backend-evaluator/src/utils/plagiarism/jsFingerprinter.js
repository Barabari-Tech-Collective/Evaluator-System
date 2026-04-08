import * as acorn from 'acorn';
import * as walk from 'acorn-walk';
import crypto from 'crypto';

/**
 * Generates a logical fingerprint of JavaScript code.
 * Strips identifiers, comments, and values to create a "skeleton".
 */
export function generateJsFingerprint(code) {
    try {
        const ast = acorn.parse(code, {
            ecmaVersion: 'latest',
            sourceType: 'module',
            allowHashBang: true
        });

        const tokens = [];

        walk.full(ast, (node) => {
            // We want to capture the STRUCTURE, not the names.
            // Push node type + some structural markers
            tokens.push(node.type);
            
            if (node.type === 'Literal') {
                tokens.push(typeof node.value); // Keep type, not value
            }
            if (node.type === 'Identifier') {
                // Ignore the name itself
                tokens.push('ID');
            }
        });

        const skeleton = tokens.join('|');
        return crypto.createHash('sha256').update(skeleton).digest('hex');
    } catch (err) {
        console.error('[jsFingerprinter] Failed to parse code for fingerprinting:', err.message);
        // Fallback to a normalized text hash if AST fails
        const normalized = code.replace(/\s+/g, '').replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '');
        return crypto.createHash('sha256').update(normalized).digest('hex');
    }
}

/**
 * Extracts all relevant JS files from a directory to create a composite fingerprint.
 */
import fs from 'fs-extra';
import path from 'path';

export async function generateProjectFingerprint(projectPath) {
    const files = await fs.readdir(projectPath, { recursive: true });
    const jsFiles = files.filter(f => f.endsWith('.js') && !f.includes('node_modules') && !f.includes('test'));
    
    let combinedSkeleton = '';
    for (const file of jsFiles.sort()) {
        const fullPath = path.join(projectPath, file);
        const code = await fs.readFile(fullPath, 'utf8');
        combinedSkeleton += generateJsFingerprint(code);
    }
    
    return crypto.createHash('sha256').update(combinedSkeleton).digest('hex');
}
