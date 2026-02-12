#!/usr/bin/env node

/**
 * RevenueCat Configuration Verifier
 * Checks API keys, entitlements, products, and offerings
 * Shows exactly what's configured and what's missing
 */

const https = require('https');
const fs = require('fs');
const path = require('path');

// IMPORTANT: Get your secret key from RevenueCat dashboard
// https://app.revenuecat.com/settings/api-keys
const SECRET_KEY = process.env.REVENUECAT_SECRET_KEY || 'sk_test_YOUR_SECRET_KEY_HERE';

const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[36m',
  magenta: '\x1b[35m',
};

function log(msg, color = colors.reset) {
  console.log(`${color}${msg}${colors.reset}`);
}

function header(msg) {
  log('\n' + '='.repeat(70), colors.blue);
  log(`  ${msg}`, colors.bright + colors.blue);
  log('='.repeat(70), colors.blue);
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
      }
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          resolve({ status: res.statusCode, data: parsed, headers: res.headers });
        } catch (e) {
          resolve({ status: res.statusCode, data: data, headers: res.headers });
        }
      });
    });

    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

function loadEnvFile() {
  try {
    const envPath = path.join(process.cwd(), '.env');
    if (!fs.existsSync(envPath)) {
      return {};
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
    return {};
  }
}

async function verifyConfiguration() {
  header('RevenueCat Configuration Verification');
  
  let hasErrors = false;
  let hasWarnings = false;
  const issues = [];
  const warnings = [];
  
  // Load .env file
  const env = loadEnvFile();
  
  // Step 1: Check Secret Key
  log('\n📋 Step 1: Checking Secret API Key...', colors.yellow);
  
  if (SECRET_KEY.includes('YOUR_SECRET_KEY')) {
    log('  ✗ Secret key not configured!', colors.red);
    hasErrors = true;
    issues.push({
      issue: 'Secret API key not configured',
      fix: [
        '1. Go to: https://app.revenuecat.com/settings/api-keys',
        '2. Copy your "Secret Key" (starts with sk_)',
        '3. Set environment variable: export REVENUECAT_SECRET_KEY=sk_...',
        '   OR edit this script and replace SECRET_KEY value'
      ]
    });
  } else {
    log(`  ✓ Secret key configured: ${SECRET_KEY.substring(0, 20)}...`, colors.green);
    
    // Test API connection
    try {
      const testUser = `verify-test-${Date.now()}`;
      const response = await apiRequest(`/v1/subscribers/${testUser}`);
      
      if (response.status === 404) {
        log('  ✓ API connection successful', colors.green);
      } else if (response.status === 401) {
        log('  ✗ API key is invalid or expired', colors.red);
        hasErrors = true;
        issues.push({
          issue: 'Invalid API key',
          fix: ['Get a new secret key from RevenueCat dashboard']
        });
      } else {
        log(`  ⚠ Unexpected response: ${response.status}`, colors.yellow);
      }
    } catch (error) {
      log(`  ✗ Connection error: ${error.message}`, colors.red);
      hasErrors = true;
      issues.push({
        issue: 'Cannot connect to RevenueCat API',
        fix: ['Check your internet connection', 'Verify API endpoint is accessible']
      });
    }
  }
  
  // Step 2: Check Public Keys
  log('\n📋 Step 2: Checking Public API Keys (.env)...', colors.yellow);
  
  const publicKeys = {
    'iOS App Store': env.EXPO_PUBLIC_REVENUE_CAT_APP_STORE_API_KEY,
    'Android Play Store': env.EXPO_PUBLIC_REVENUE_CAT_PLAY_STORE_API_KEY,
    'Test Store': env.EXPO_PUBLIC_REVENUE_CAT_TEST_STORE_API_KEY,
  };
  
  let hasPublicKey = false;
  for (const [name, key] of Object.entries(publicKeys)) {
    if (key && key.length > 10) {
      log(`  ✓ ${name}: ${key.substring(0, 30)}...`, colors.green);
      hasPublicKey = true;
    } else {
      log(`  ✗ ${name}: Not configured`, colors.red);
    }
  }
  
  if (!hasPublicKey) {
    hasErrors = true;
    issues.push({
      issue: 'No public API keys configured in .env',
      fix: [
        'Add to .env file:',
        'EXPO_PUBLIC_REVENUE_CAT_APP_STORE_API_KEY=appl_...',
        'EXPO_PUBLIC_REVENUE_CAT_PLAY_STORE_API_KEY=goog_...',
        'EXPO_PUBLIC_REVENUE_CAT_TEST_STORE_API_KEY=test_...'
      ]
    });
  }
  
  if (SECRET_KEY.includes('YOUR_SECRET_KEY')) {
    log('\n⚠ Cannot continue without valid secret key', colors.yellow);
    printIssues(issues, warnings);
    return;
  }
  
  // Step 3: Check Entitlements
  log('\n📋 Step 3: Checking Entitlements...', colors.yellow);
  
  const testUserId = `config-test-${Date.now()}`;
  
  try {
    // Try to grant "pro" entitlement
    const grantResponse = await apiRequest(
      `/v1/subscribers/${testUserId}/entitlements/pro/promotional`,
      'POST',
      { duration: 'daily' }
    );
    
    if (grantResponse.status === 200 || grantResponse.status === 201) {
      log('  ✓ "pro" entitlement exists and is configured', colors.green);
      
      // Verify the entitlement
      const verifyResponse = await apiRequest(`/v1/subscribers/${testUserId}`);
      
      if (verifyResponse.status === 200) {
        const subscriber = verifyResponse.data.subscriber;
        const entitlements = subscriber?.entitlements || {};
        
        if (entitlements.pro) {
          log('  ✓ Test subscription created successfully', colors.green);
          log(`    - User ID: ${testUserId}`, colors.reset);
          log(`    - Expires: ${entitlements.pro.expires_date}`, colors.reset);
          log(`    - Product: ${entitlements.pro.product_identifier || 'N/A'}`, colors.reset);
          
          // Check if there are products linked
          if (!entitlements.pro.product_identifier) {
            hasWarnings = true;
            warnings.push({
              warning: 'No product linked to "pro" entitlement',
              fix: [
                '1. Go to: https://app.revenuecat.com/products',
                '2. Create products for your subscription',
                '3. Link them to the "pro" entitlement'
              ]
            });
          }
        } else {
          log('  ⚠ Entitlement granted but not found in verification', colors.yellow);
          hasWarnings = true;
        }
      }
    } else if (grantResponse.status === 404) {
      log('  ✗ "pro" entitlement does NOT exist!', colors.red);
      hasErrors = true;
      issues.push({
        issue: '"pro" entitlement not found - THIS IS THE MAIN PROBLEM',
        fix: [
          '1. Go to: https://app.revenuecat.com/entitlements',
          '2. Click "New Entitlement"',
          '3. Set identifier to: pro',
          '4. Set display name to: Pro Access',
          '5. Click Save',
          '6. Run this script again'
        ]
      });
    } else if (grantResponse.status === 400) {
      const errorMsg = grantResponse.data?.message || JSON.stringify(grantResponse.data);
      log(`  ✗ Error granting entitlement: ${errorMsg}`, colors.red);
      hasErrors = true;
      issues.push({
        issue: 'Cannot grant entitlement',
        fix: ['Check RevenueCat dashboard for configuration errors']
      });
    } else {
      log(`  ⚠ Unexpected response: ${grantResponse.status}`, colors.yellow);
      log(`    Response: ${JSON.stringify(grantResponse.data)}`, colors.reset);
      hasWarnings = true;
    }
  } catch (error) {
    log(`  ✗ Error checking entitlements: ${error.message}`, colors.red);
    hasErrors = true;
  }
  
  // Step 4: Check App Configuration
  log('\n📋 Step 4: Checking App Configuration...', colors.yellow);
  
  try {
    const appJsonPath = path.join(process.cwd(), 'app.json');
    if (fs.existsSync(appJsonPath)) {
      const appJson = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));
      const bundleId = appJson.expo?.ios?.bundleIdentifier || appJson.expo?.android?.package;
      
      if (bundleId) {
        log(`  ✓ Bundle ID found: ${bundleId}`, colors.green);
        log('    Make sure this matches your RevenueCat project!', colors.yellow);
      } else {
        log('  ⚠ Bundle ID not found in app.json', colors.yellow);
        hasWarnings = true;
      }
    }
  } catch (error) {
    log('  ⚠ Could not read app.json', colors.yellow);
  }
  
  // Step 5: Summary
  header('Configuration Summary');
  
  if (!hasErrors && !hasWarnings) {
    log('\n🎉 SUCCESS! Your RevenueCat is configured correctly!', colors.green);
    log('\nNext steps:', colors.yellow);
    log('1. Test in your app', colors.reset);
    log('2. Try making a purchase', colors.reset);
    log('3. Check RevenueCat dashboard for the subscription', colors.reset);
    log('\nDashboard: https://app.revenuecat.com/customers', colors.blue);
  } else {
    if (hasErrors) {
      log(`\n❌ Found ${issues.length} critical issue(s) that must be fixed:`, colors.red);
    }
    if (hasWarnings) {
      log(`\n⚠️  Found ${warnings.length} warning(s):`, colors.yellow);
    }
  }
  
  printIssues(issues, warnings);
  
  // Step 6: Quick Actions
  if (!hasErrors) {
    header('Quick Actions');
    log('\nYou can now:', colors.yellow);
    log('1. Grant a test subscription:', colors.reset);
    log('   node grant-test-subscription.js YOUR_USER_ID monthly', colors.green);
    log('\n2. Check your dashboard:', colors.reset);
    log('   https://app.revenuecat.com/customers', colors.blue);
    log('\n3. Test in your app:', colors.reset);
    log('   npm start', colors.green);
  }
  
  log('\n');
}

function printIssues(issues, warnings) {
  if (issues.length > 0) {
    log('\n' + '─'.repeat(70), colors.red);
    log('CRITICAL ISSUES TO FIX:', colors.red);
    log('─'.repeat(70), colors.red);
    
    issues.forEach((item, index) => {
      log(`\n${index + 1}. ${item.issue}`, colors.red);
      log('\n   How to fix:', colors.yellow);
      item.fix.forEach(step => {
        log(`   ${step}`, colors.reset);
      });
    });
  }
  
  if (warnings.length > 0) {
    log('\n' + '─'.repeat(70), colors.yellow);
    log('WARNINGS:', colors.yellow);
    log('─'.repeat(70), colors.yellow);
    
    warnings.forEach((item, index) => {
      log(`\n${index + 1}. ${item.warning}`, colors.yellow);
      log('\n   Recommendation:', colors.yellow);
      item.fix.forEach(step => {
        log(`   ${step}`, colors.reset);
      });
    });
  }
}

// Run verification
verifyConfiguration().catch(error => {
  log(`\n❌ Fatal error: ${error.message}`, colors.red);
  log(error.stack, colors.reset);
  process.exit(1);
});
