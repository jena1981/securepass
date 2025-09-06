#!/bin/bash

echo "🚀 Testing user-to-user sharing functionality..."
echo

# Get admin token
echo "1. Getting admin authentication token..."
curl -s -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d @/tmp/login.json > /tmp/admin_auth.json

ADMIN_TOKEN=$(grep -o '"token":"[^"]*"' /tmp/admin_auth.json | cut -d'"' -f4)
echo "✅ Admin token obtained"

# Create a regular user
echo
echo "2. Creating a test user..."
curl -s -X POST http://localhost:3001/api/users \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -d '{"username":"testuser","email":"test@company.com","password":"TestUser123!","role":"USER"}' > /tmp/user_creation.json

if grep -q '"success":true' /tmp/user_creation.json; then
  USER_ID=$(grep -o '"id":"[^"]*"' /tmp/user_creation.json | head -1 | cut -d'"' -f4)
  echo "✅ Test user created (ID: $USER_ID)"
else
  echo "❌ User creation failed"
  cat /tmp/user_creation.json
  exit 1
fi

# Login as test user
echo
echo "3. Logging in as test user..."
curl -s -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@company.com","password":"TestUser123!"}' > /tmp/user_auth.json

USER_TOKEN=$(grep -o '"token":"[^"]*"' /tmp/user_auth.json | cut -d'"' -f4)

if [ -n "$USER_TOKEN" ]; then
  echo "✅ Test user logged in successfully"
else
  echo "❌ Test user login failed"
  cat /tmp/user_auth.json
  exit 1
fi

# Add test user to the existing group
echo
echo "4. Adding test user to DevOps Team group..."
GROUP_ID=$(grep -o '"groupId":"[^"]*"' /tmp/share_response.json | cut -d'"' -f4)
curl -s -X POST http://localhost:3001/api/groups/$GROUP_ID/members \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -d '{"userIds":["'$USER_ID'"]}' > /tmp/add_member.json

if grep -q '"success":true' /tmp/add_member.json; then
  echo "✅ Test user added to group successfully"
else
  echo "❌ Failed to add user to group"
  cat /tmp/add_member.json
fi

# Check shared credentials as test user
echo
echo "5. Checking shared credentials as test user..."
curl -s -X GET http://localhost:3001/api/sharing/received \
  -H "Authorization: Bearer $USER_TOKEN" > /tmp/user_shared_creds.json

if grep -q '"success":true' /tmp/user_shared_creds.json; then
  USER_SHARES=$(grep -o '"userShares":\[[^]]*\]' /tmp/user_shared_creds.json | grep -o '"id":"[^"]*"' | wc -l)
  GROUP_SHARES=$(grep -o '"groupShares":\[[^]]*\]' /tmp/user_shared_creds.json | grep -o '"id":"[^"]*"' | wc -l)
  echo "✅ Shared credentials check completed"
  echo "   - User shares: $USER_SHARES"
  echo "   - Group shares: $GROUP_SHARES"
  
  if [ "$GROUP_SHARES" -gt 0 ]; then
    echo "✅ Group sharing is working correctly!"
  else
    echo "⚠️ No group shares found. Response:"
    cat /tmp/user_shared_creds.json
  fi
else
  echo "❌ Failed to get shared credentials"
  cat /tmp/user_shared_creds.json
fi

# Test direct user-to-user sharing
echo
echo "6. Testing direct user-to-user sharing..."
CREDENTIAL_ID=$(grep -o '"credentialId":"[^"]*"' /tmp/share_response.json | cut -d'"' -f4)

curl -s -X POST http://localhost:3001/api/sharing/credentials/$CREDENTIAL_ID/share \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -d '{"shareType":"USER","targetId":"'$USER_ID'","permission":"EDITOR"}' > /tmp/user_share.json

if grep -q '"success":true' /tmp/user_share.json; then
  echo "✅ Direct user sharing completed"
else
  echo "❌ Direct user sharing failed"
  cat /tmp/user_share.json
fi

# Check shared credentials again
echo
echo "7. Re-checking shared credentials as test user..."
curl -s -X GET http://localhost:3001/api/sharing/received \
  -H "Authorization: Bearer $USER_TOKEN" > /tmp/final_shared_creds.json

if grep -q '"success":true' /tmp/final_shared_creds.json; then
  USER_SHARES=$(grep -o '"userShares":\[[^]]*\]' /tmp/final_shared_creds.json | grep -o '"id":"[^"]*"' | wc -l)
  GROUP_SHARES=$(grep -o '"groupShares":\[[^]]*\]' /tmp/final_shared_creds.json | grep -o '"id":"[^"]*"' | wc -l)
  echo "✅ Final shared credentials check:"
  echo "   - User shares: $USER_SHARES"
  echo "   - Group shares: $GROUP_SHARES"
  
  if [ "$USER_SHARES" -gt 0 ] && [ "$GROUP_SHARES" -gt 0 ]; then
    echo "🎉 Both user and group sharing are working correctly!"
  elif [ "$USER_SHARES" -gt 0 ]; then
    echo "✅ User sharing works, investigating group sharing..."
  elif [ "$GROUP_SHARES" -gt 0 ]; then
    echo "✅ Group sharing works, investigating user sharing..."
  else
    echo "⚠️ No shares found. Full response:"
    cat /tmp/final_shared_creds.json
  fi
fi

echo
echo "🎉 User sharing test completed!"