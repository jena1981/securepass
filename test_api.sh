#!/bin/bash

echo "🚀 Starting API testing for sharing functionality..."
echo

# Get JWT token
echo "1. Getting authentication token..."
curl -s -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d @/tmp/login.json > /tmp/auth_response.json

TOKEN=$(grep -o '"token":"[^"]*"' /tmp/auth_response.json | cut -d'"' -f4)

if [ -z "$TOKEN" ]; then
  echo "❌ Failed to get authentication token"
  exit 1
fi

echo "✅ Authentication token obtained (${TOKEN:0:50}...)"
echo

# Test 2: Create a group
echo "2. Testing group creation..."
curl -s -X POST http://localhost:3001/api/groups \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"name":"DevOps Team","description":"Development Operations team for infrastructure credentials"}' > /tmp/group_response.json

if grep -q '"success":true' /tmp/group_response.json; then
  GROUP_ID=$(grep -o '"id":"[^"]*"' /tmp/group_response.json | head -1 | cut -d'"' -f4)
  echo "✅ Group created successfully (ID: $GROUP_ID)"
else
  echo "❌ Group creation failed"
  cat /tmp/group_response.json
fi
echo

# Test 3: List groups
echo "3. Testing group listing..."
curl -s -X GET http://localhost:3001/api/groups/my \
  -H "Authorization: Bearer $TOKEN" > /tmp/groups_list.json

if grep -q '"success":true' /tmp/groups_list.json; then
  GROUPS_COUNT=$(grep -o '"name":"[^"]*"' /tmp/groups_list.json | wc -l)
  echo "✅ Groups listed successfully (Found: $GROUPS_COUNT groups)"
else
  echo "❌ Group listing failed"
  cat /tmp/groups_list.json
fi
echo

# Test 4: Create a test credential
echo "4. Testing credential creation..."
curl -s -X POST http://localhost:3001/api/credentials \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"title":"Test vCenter Server","type":"VCENTER","username":"administrator@vsphere.local","password":"TestPassword123!","url":"https://vcenter.test.local","notes":"Test vCenter for sharing","tags":["test","infrastructure"]}' > /tmp/credential_response.json

if grep -q '"success":true' /tmp/credential_response.json; then
  CREDENTIAL_ID=$(grep -o '"id":"[^"]*"' /tmp/credential_response.json | head -1 | cut -d'"' -f4)
  echo "✅ Credential created successfully (ID: $CREDENTIAL_ID)"
else
  echo "❌ Credential creation failed"
  cat /tmp/credential_response.json
fi
echo

# Test 5: List credentials
echo "5. Testing credentials listing..."
curl -s -X GET http://localhost:3001/api/credentials \
  -H "Authorization: Bearer $TOKEN" > /tmp/credentials_list.json

if grep -q '"success":true' /tmp/credentials_list.json; then
  CREDENTIALS_COUNT=$(grep -o '"title":"[^"]*"' /tmp/credentials_list.json | wc -l)
  echo "✅ Credentials listed successfully (Found: $CREDENTIALS_COUNT credentials)"
else
  echo "❌ Credentials listing failed"
  cat /tmp/credentials_list.json
fi
echo

# Test 6: Test group sharing (if we have both group and credential)
if [ -n "$GROUP_ID" ] && [ -n "$CREDENTIAL_ID" ]; then
  echo "6. Testing credential sharing with group..."
  curl -s -X POST http://localhost:3001/api/sharing/credentials/$CREDENTIAL_ID/share \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer $TOKEN" \
    -d "{\"shareType\":\"GROUP\",\"targetId\":\"$GROUP_ID\",\"permission\":\"VIEWER\"}" > /tmp/share_response.json

  if grep -q '"success":true' /tmp/share_response.json; then
    echo "✅ Credential shared with group successfully"
  else
    echo "❌ Credential sharing failed"
    cat /tmp/share_response.json
  fi
else
  echo "6. ⚠️ Skipping group sharing test (missing group or credential ID)"
fi
echo

# Test 7: Test getting shared credentials
echo "7. Testing shared credentials retrieval..."
curl -s -X GET http://localhost:3001/api/sharing/received \
  -H "Authorization: Bearer $TOKEN" > /tmp/shared_credentials.json

if grep -q '"success":true' /tmp/shared_credentials.json; then
  USER_SHARES=$(grep -o '"userShares":\[[^]]*\]' /tmp/shared_credentials.json | grep -o '"id":"[^"]*"' | wc -l)
  GROUP_SHARES=$(grep -o '"groupShares":\[[^]]*\]' /tmp/shared_credentials.json | grep -o '"id":"[^"]*"' | wc -l)
  echo "✅ Shared credentials retrieved (User shares: $USER_SHARES, Group shares: $GROUP_SHARES)"
else
  echo "❌ Shared credentials retrieval failed"
  cat /tmp/shared_credentials.json
fi
echo

echo "🎉 API testing completed!"
echo
echo "📊 Test Summary:"
echo "- Authentication: ✅"
echo "- Group Creation: $([ -n "$GROUP_ID" ] && echo "✅" || echo "❌")"
echo "- Credential Creation: $([ -n "$CREDENTIAL_ID" ] && echo "✅" || echo "❌")"
echo "- Sharing System: $(grep -q '"success":true' /tmp/share_response.json 2>/dev/null && echo "✅" || echo "⚠️")"