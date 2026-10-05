const crypto = require('crypto');

const ITERATIONS = 100000;

function hashPassword(password) {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.pbkdf2Sync(password, salt, ITERATIONS, 64, 'sha256').toString('hex');
    return `pbkdf2:${salt}:${hash}`;
}

function verifyPassword(provided, stored) {
    if (!stored || !stored.startsWith('pbkdf2:')) return false;
    const [, salt, expectedHash] = stored.split(':');
    const candidateHash = crypto.pbkdf2Sync(provided, salt, ITERATIONS, 64, 'sha256').toString('hex');
    try {
        return crypto.timingSafeEqual(Buffer.from(candidateHash, 'hex'), Buffer.from(expectedHash, 'hex'));
    } catch {
        return false;
    }
}

module.exports = { hashPassword, verifyPassword };
