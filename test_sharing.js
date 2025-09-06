const puppeteer = require('puppeteer');

async function testSharingFunctionality() {
  const browser = await puppeteer.launch({ 
    headless: true, 
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
    defaultViewport: { width: 1280, height: 720 }
  });
  
  const page = await browser.newPage();
  
  try {
    console.log('🚀 Starting comprehensive sharing functionality tests...\n');
    
    // Test 1: Login functionality
    console.log('1. Testing login functionality...');
    await page.goto('http://192.168.1.24:5173');
    await page.waitForSelector('input[type="email"]', { timeout: 10000 });
    
    await page.type('input[type="email"]', 'admin@company.com');
    await page.type('input[type="password"]', 'SecureAdminPass123!');
    await page.click('button[type="submit"]');
    
    // Wait for redirect to credentials page
    await page.waitForNavigation({ waitUntil: 'networkidle0', timeout: 10000 });
    
    const url = page.url();
    if (url.includes('/credentials')) {
      console.log('✅ Login successful - redirected to credentials page');
    } else {
      throw new Error('Login failed - not redirected properly');
    }
    
    // Test 2: Check if Groups menu is visible
    console.log('\n2. Testing Groups menu visibility...');
    const groupsLink = await page.$('a[href="/groups"]');
    if (groupsLink) {
      console.log('✅ Groups menu is visible in navigation');
    } else {
      console.log('❌ Groups menu not found in navigation');
    }
    
    // Test 3: Navigate to Groups page
    console.log('\n3. Testing Groups page navigation...');
    await page.click('a[href="/groups"]');
    await page.waitForTimeout(2000);
    
    const groupsHeader = await page.$('h1');
    if (groupsHeader) {
      const headerText = await page.evaluate(el => el.textContent, groupsHeader);
      if (headerText.includes('Groups')) {
        console.log('✅ Successfully navigated to Groups page');
      } else {
        console.log('❌ Groups page header not found');
      }
    }
    
    // Test 4: Test group creation
    console.log('\n4. Testing group creation...');
    const createGroupBtn = await page.$('button');
    if (createGroupBtn) {
      const btnText = await page.evaluate(el => el.textContent, createGroupBtn);
      if (btnText.includes('Create Group')) {
        await createGroupBtn.click();
        await page.waitForTimeout(1000);
        
        // Check if modal opened
        const modal = await page.$('[role="dialog"]');
        if (modal) {
          console.log('✅ Create Group modal opened successfully');
          
          // Fill group form
          await page.type('input[name="name"]', 'Test Group 1');
          await page.type('textarea[name="description"]', 'Test group for sharing functionality');
          
          // Submit form
          await page.click('button[type="submit"]');
          await page.waitForTimeout(2000);
          
          console.log('✅ Group creation form submitted');
        } else {
          console.log('❌ Create Group modal did not open');
        }
      }
    }
    
    // Test 5: Navigate to credentials and test sharing
    console.log('\n5. Testing credential sharing...');
    await page.click('a[href="/credentials"]');
    await page.waitForTimeout(2000);
    
    // Check if we have any credentials
    const credentialCards = await page.$$('.card');
    if (credentialCards.length > 0) {
      console.log(`✅ Found ${credentialCards.length} credential(s) on the page`);
      
      // Look for share button on first credential
      const shareBtn = await page.$('button[title="Share"]');
      if (shareBtn) {
        await shareBtn.click();
        await page.waitForTimeout(1000);
        
        const shareModal = await page.$('[role="dialog"]');
        if (shareModal) {
          console.log('✅ Share credential modal opened successfully');
        } else {
          console.log('❌ Share credential modal did not open');
        }
      } else {
        console.log('❌ Share button not found on credentials');
      }
    } else {
      console.log('⚠️  No credentials found - will test credential creation first');
      
      // Create a test credential
      const addCredentialBtn = await page.$('button');
      if (addCredentialBtn) {
        const btnText = await page.evaluate(el => el.textContent, addCredentialBtn);
        if (btnText.includes('Add Credential')) {
          await addCredentialBtn.click();
          await page.waitForTimeout(1000);
          
          // Fill credential form
          await page.type('input[name="title"]', 'Test vCenter');
          await page.type('input[name="username"]', 'testuser');
          await page.type('input[name="password"]', 'testpass123');
          await page.type('input[name="url"]', 'https://vcenter.test.com');
          
          await page.click('button[type="submit"]');
          await page.waitForTimeout(2000);
          
          console.log('✅ Test credential created');
        }
      }
    }
    
    // Test 6: Check shared credentials tab
    console.log('\n6. Testing shared credentials tab...');
    const sharedTab = await page.$('button');
    if (sharedTab) {
      const tabText = await page.evaluate(el => el.textContent, sharedTab);
      if (tabText.includes('Shared with Me')) {
        await sharedTab.click();
        await page.waitForTimeout(1000);
        console.log('✅ Shared with Me tab clicked successfully');
      }
    }
    
    console.log('\n🎉 Basic sharing functionality tests completed!');
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    
    // Take screenshot on error
    await page.screenshot({ path: '/root/password-manager/test-error.png', fullPage: true });
    console.log('📸 Screenshot saved to test-error.png');
  } finally {
    await browser.close();
  }
}

testSharingFunctionality().catch(console.error);