#!/usr/bin/env node

/**
 * Check Subscription in Database
 * Verifies subscription data is correctly saved in Supabase
 */

const https = require('https');
const fs = require('fs');
const path = require('path');

// Load .env file
function loadEnv() {
  try {
    const envPath = path.join(process.cwd(), '.env');
    if (!fs.existsSync(envPath)) {
      console.error('❌ .env file not found');
      process.exit(1);
    }
    
    const envContent = fs.readFileSync(envPath, 'utf8');
    const env = {};
    
    envContent.split('\n').forEach(line => {
      const match = line.match(/^([^=:#]+)=(.*)$/);
      if (match) {
        const key = match[1].trim();
        const value = match[2].trim().replace(/^["']|["']$/g, '');
        env[key] = value;
      }
    });
    
    return env;
  } catch (error) {
    console.error('❌ Error loading .env:', error.message);
    process.exit(1);
  }
}

const env = loadEnv();
const SUPABASE_URL = env.EXPO_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.error('❌ Supabase credentials not found in .env');
  process.exit(1);
}

const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[36m',
  bold: '\x1b[1m',
};

function log(msg, color = colors.reset) {
  console.log(`${color}${msg}${colors.reset}`);
}

function makeRequest(url, options = {}) {
  return new Promise((resolve, reject) => {
    const urlObj = new URL(url);
    const requestOptions = {
      hostname: urlObj.hostname,
      port: urlObj.port || 443,
      path: urlObj.pathname + urlObj.search,
      method: options.method || 'GET',
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
        ...options.headers,
      }
    };

    const req = https.request(requestOptions, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(data) });
        } catch (e) {
          resolve({ status: res.statusCode, data: data });
        }
      });
    });

    req.on('error', reject);
    if (options.body) {
      req.write(JSON.stringify(options.body));
    }
    req.end();
  });
}

async function checkSubscriptions() {
  log('\n' + '='.repeat(70), colors.blue);
  log('  Subscription Database Check', colors.bold + colors.blue);
  log('='.repeat(70) + '\n', colors.blue);

  try {
    // Get all subscriptions
    const url = `${SUPABASE_URL}/rest/v1/subscriptions?select=*`;
    const response = await makeRequest(url);

    if (response.status !== 200) {
      log('❌ Failed to fetch subscriptions', colors.red);
      log(`Status: ${response.status}`, colors.red);
      log(`Response: ${JSON.stringify(response.data, null, 2)}`, colors.reset);
      return;
    }

    const subscriptions = response.data;

    if (!Array.isArray(subscriptions) || subscriptions.length === 0) {
      log('⚠️  No subscriptions found in database', colors.yellow);
      log('\nThis means:', colors.yellow);
      log('1. No one has purchased a subscription yet', colors.reset);
      log('2. Or subscriptions are not being saved correctly', colors.reset);
      log('\nTo test, run:', colors.yellow);
      log('  node grant-test-subscription.js YOUR_USER_ID monthly', colors.green);
      return;
    }

    log(`✓ Found ${subscriptions.length} subscription(s)\n`, colors.green);

    subscriptions.forEach((sub, index) => {
      log(`Subscription ${index + 1}:`, colors.bold);
      log(`  User ID: ${sub.user_id}`, colors.reset);
      log(`  Status: ${sub.status}`, sub.status === 'active' ? colors.green : colors.red);
      log(`  Entitlement: ${sub.entitlement_id}`, colors.reset);
      log(`  Product ID: ${sub.product_id || 'N/A'}`, colors.reset);
      log(`  Store: ${sub.store || 'N/A'}`, colors.reset);
      
      if (sub.expiration_date) {
        const expDate = new Date(sub.expiration_date);
        const now = new Date();
        const isExpired = expDate < now;
        log(`  Expires: ${expDate.toLocaleString()}`, isExpired ? colors.red : colors.green);
        log(`  ${isExpired ? '✗ EXPIRED' : '✓ Active'}`, isExpired ? colors.red : colors.green);
      } else {
        log(`  Expires: Never (lifetime)`, colors.green);
      }
      
      if (sub.original_purchase_date) {
        log(`  Purchased: ${new Date(sub.original_purchase_date).toLocaleString()}`, colors.reset);
      }
      
      log(`  Will Renew: ${sub.will_renew ? 'Yes' : 'No'}`, colors.reset);
      log(`  Is Trial: ${sub.is_trial ? 'Yes' : 'No'}`, colors.reset);
      log(`  Updated: ${new Date(sub.updated_at).toLocaleString()}`, colors.reset);
      
      // Check if subscription should grant access
      const isActive = sub.status === 'active';
      const notExpired = !sub.expiration_date || new Date(sub.expiration_date) > new Date();
      const shouldHaveAccess = isActive && notExpired;
      
      log(`\n  Should Have Access: ${shouldHaveAccess ? '✓ YES' : '✗ NO'}`, 
          shouldHaveAccess ? colors.green : colors.red);
      
      if (!shouldHaveAccess) {
        log(`  Reason: `, colors.yellow);
        if (!isActive) log(`    - Status is not "active" (current: ${sub.status})`, colors.yellow);
        if (!notExpired) log(`    - Subscription has expired`, colors.yellow);
      }
      
      log(''); // Empty line between subscriptions
    });

    // Summary
    log('='.repeat(70), colors.blue);
    log('Summary:', colors.bold);
    const activeCount = subscriptions.filter(s => {
      const isActive = s.status === 'active';
      const notExpired = !s.expiration_date || new Date(s.expiration_date) > new Date();
      return isActive && notExpired;
    }).length;
    
    log(`  Total Subscriptions: ${subscriptions.length}`, colors.reset);
    log(`  Active Subscriptions: ${activeCount}`, activeCount > 0 ? colors.green : colors.yellow);
    log(`  Inactive/Expired: ${subscriptions.length - activeCount}`, colors.reset);

    if (activeCount === 0 && subscriptions.length > 0) {
      log('\n⚠️  Warning: Subscriptions exist but none are active!', colors.yellow);
      log('Check the reasons above for each subscription.', colors.yellow);
    }

  } catch (error) {
    log('❌ Error checking subscriptions:', colors.red);
    log(error.message, colors.red);
    if (error.stack) {
      log(error.stack, colors.reset);
    }
  }

  log('\n');
}

// Get user ID from command line
const userId = process.argv[2];

if (userId) {
  log(`\nChecking subscription for user: ${userId}`, colors.yellow);
  
  (async () => {
    try {
      const url = `${SUPABASE_URL}/rest/v1/subscriptions?user_id=eq.${userId}&select=*`;
      const response = await makeRequest(url);

      if (response.status !== 200) {
        log('❌ Failed to fetch subscription', colors.red);
        return;
      }

      const subscriptions = response.data;

      if (!Array.isArray(subscriptions) || subscriptions.length === 0) {
        log('✗ No subscription found for this user', colors.red);
        log('\nTo grant a test subscription:', colors.yellow);
        log(`  node grant-test-subscription.js ${userId} monthly`, colors.green);
        return;
      }

      const sub = subscriptions[0];
      log('\n✓ Subscription found!', colors.green);
      log(JSON.stringify(sub, null, 2), colors.reset);
      
      const isActive = sub.status === 'active';
      const notExpired = !sub.expiration_date || new Date(sub.expiration_date) > new Date();
      const shouldHaveAccess = isActive && notExpired;
      
      log(`\nShould have Pro access: ${shouldHaveAccess ? '✓ YES' : '✗ NO'}`, 
          shouldHaveAccess ? colors.green : colors.red);
    } catch (error) {
      log('❌ Error:', colors.red);
      log(error.message, colors.red);
    }
  })();
} else {
  checkSubscriptions();
}
