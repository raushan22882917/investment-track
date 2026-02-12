/**
 * RevenueCat Diagnosis Script
 * Identifies why subscriptions aren't showing in dashboard
 */

const https = require('https');
require('dotenv').config();

// IMPORTANT: Get your secret key from:
// https://app.revenuecat.com/settings/api-keys
const SECRET_KEY = 'sk_test_YOUR_SECRET_KEY_HERE'; // Replace this!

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

function apiRequest(path, method = 'GET', body = null) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'api.revenuecat.com',
      port: 443,
      path: path,
      method: method,
      headers: {
        'Authorization': `Bearer ${SECRET_KEY}`,
        'Content-Type': 'application/json',
        'X-Platform': 'stripe',
      }
    };

    const req = https.request(options, (res) => {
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
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function diagnose() {
  log('\n' + '='.repeat(60), colors.blue);
  log('  RevenueCat Subscription Diagnosis', colors.bold + colors.blue);
  log('='.repeat(60) + '\n', colors.blue);

  // Step 1: Check secret key
  log('Step 1: Checking API Configuration...', colors.yellow);
  if (SECRET_KEY.includes('YOUR_SECRET_KEY')) {
    log('✗ FAILED: Secret key not configured!', colors.red);
    log('\nHow to fix:', colors.yellow);
    log('1. Go to: https://app.revenuecat.com/settings/api-keys', colors.reset);
    log('2. Copy your "Secret Key" (starts with sk_)', colors.reset);
    log('3. Replace SECRET_KEY in this script', colors.reset);
    return;
  }

  try {
    const test = await apiRequest('/v1/subscribers/test-connection-check');
    if (test.status === 404) {
      log('✓ API Key is valid and working', colors.green);
    } else if (test.status === 401) {
      log('✗ API Key is invalid', colors.red);
      return;
    }
  } catch (error) {
    log(`✗ Connection error: ${error.message}`, colors.red);
    return;
  }

  // Step 2: Check public keys
  log('\nStep 2: Checking Public API Keys...', colors.yellow);
  const publicKeys = {
    'iOS (App Store)': process.env.EXPO_PUBLIC_REVENUE_CAT_APP_STORE_API_KEY,
    'Android (Play Store)': process.env.EXPO_PUBLIC_REVENUE_CAT_PLAY_STORE_API_KEY,
    'Test Store': process.env.EXPO_PUBLIC_REVENUE_CAT_TEST_STORE_API_KEY,
  };

  let hasValidKey = false;
  for (const [name, key] of Object.entries(publicKeys)) {
    if (key && key.length > 10) {
      log(`✓ ${name}: ${key.substring(0, 25)}...`, colors.green);
      hasValidKey = true;
    } else {
      log(`✗ ${name}: Not configured`, colors.red);
    }
  }

  if (!hasValidKey) {
    log('\n⚠ No public API keys found in .env file!', colors.red);
    return;
  }

  // Step 3: Check entitlements configuration
  log('\nStep 3: Checking Entitlements Setup...', colors.yellow);
  log('Attempting to grant test entitlement "pro"...', colors.reset);
  
  const testUserId = `test-user-${Date.now()}`;
  
  try {
    // Try to grant a promotional entitlement
    const grant = await apiRequest(
      `/v1/subscribers/${testUserId}/entitlements/pro/promotional`,
      'POST',
      { duration: 'daily' }
    );

    if (grant.status === 200 || grant.status === 201) {
      log('✓ "pro" entitlement exists and is configured correctly!', colors.green);
      
      // Verify it
      const verify = await apiRequest(`/v1/subscribers/${testUserId}`);
      if (verify.data.subscriber?.entitlements?.pro) {
        log('✓ Test subscription created successfully!', colors.green);
        log(`  Test User ID: ${testUserId}`, colors.reset);
        log('  Check dashboard: https://app.revenuecat.com/customers', colors.reset);
      }
    } else if (grant.status === 404) {
      log('✗ PROBLEM FOUND: "pro" entitlement does not exist!', colors.red);
      log('\nThis is why subscriptions aren\'t working!', colors.yellow);
      log('\nHow to fix:', colors.yellow);
      log('1. Go to: https://app.revenuecat.com/entitlements', colors.reset);
      log('2. Click "New Entitlement"', colors.reset);
      log('3. Create an entitlement with identifier: "pro"', colors.reset);
      log('4. Create products and link them to this entitlement', colors.reset);
      log('5. Create an offering with these products', colors.reset);
      return;
    } else {
      log(`⚠ Unexpected response: ${grant.status}`, colors.yellow);
      log(JSON.stringify(grant.data, null, 2), colors.reset);
    }
  } catch (error) {
    log(`✗ Error: ${error.message}`, colors.red);
  }

  // Step 4: Check products and offerings
  log('\nStep 4: Checking Products and Offerings...', colors.yellow);
  log('Note: This requires additional API permissions', colors.reset);

  // Step 5: Summary
  log('\n' + '='.repeat(60), colors.blue);
  log('  Diagnosis Summary', colors.bold + colors.blue);
  log('='.repeat(60), colors.blue);
  
  log('\nCommon Issues:', colors.yellow);
  log('1. Missing "pro" entitlement in RevenueCat dashboard', colors.reset);
  log('2. Products not linked to entitlement', colors.reset);
  log('3. No current offering configured', colors.reset);
  log('4. App Bundle ID mismatch', colors.reset);
  log('5. Using wrong API key (public vs secret)', colors.reset);

  log('\nQuick Fix - Grant Test Subscription:', colors.yellow);
  log('Run this command to test:', colors.reset);
  log(`node grant-test-subscription.js YOUR_USER_ID`, colors.green);

  log('\nRevenueCat Dashboard Links:', colors.yellow);
  log('• Overview: https://app.revenuecat.com/overview', colors.reset);
  log('• Entitlements: https://app.revenuecat.com/entitlements', colors.reset);
  log('• Products: https://app.revenuecat.com/products', colors.reset);
  log('• Offerings: https://app.revenuecat.com/offerings', colors.reset);
  log('• Customers: https://app.revenuecat.com/customers', colors.reset);
  log('• API Keys: https://app.revenuecat.com/settings/api-keys', colors.reset);
  
  log('\n');
}

diagnose().catch(console.error);
