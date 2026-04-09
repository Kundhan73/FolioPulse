#!/usr/bin/env python3

import requests
import sys
import json
from datetime import datetime

class CryptoPortfolioAPITester:
    def __init__(self, base_url="https://crypto-stock-tracker-6.preview.emergentagent.com/api"):
        self.base_url = base_url
        self.token = None
        self.user_id = None
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []

    def log_test(self, name, success, details=""):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {name} - PASSED")
        else:
            print(f"❌ {name} - FAILED: {details}")
        
        self.test_results.append({
            "test": name,
            "success": success,
            "details": details,
            "timestamp": datetime.now().isoformat()
        })

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.base_url}/{endpoint}"
        test_headers = {'Content-Type': 'application/json'}
        
        if self.token:
            test_headers['Authorization'] = f'Bearer {self.token}'
        
        if headers:
            test_headers.update(headers)

        try:
            if method == 'GET':
                response = requests.get(url, headers=test_headers, timeout=30)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=test_headers, timeout=30)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=test_headers, timeout=30)
            elif method == 'DELETE':
                response = requests.delete(url, headers=test_headers, timeout=30)

            success = response.status_code == expected_status
            details = f"Status: {response.status_code}"
            
            if not success:
                details += f", Expected: {expected_status}"
                try:
                    error_data = response.json()
                    details += f", Response: {error_data}"
                except:
                    details += f", Response: {response.text[:200]}"
            
            self.log_test(name, success, details)
            
            if success:
                try:
                    return response.json()
                except:
                    return {}
            return None

        except Exception as e:
            self.log_test(name, False, f"Exception: {str(e)}")
            return None

    def test_auth_flow(self):
        """Test complete authentication flow"""
        print("\n🔐 Testing Authentication Flow...")
        
        # Test registration with new user
        test_email = f"test_user_{datetime.now().strftime('%H%M%S')}@example.com"
        reg_data = {
            "email": test_email,
            "password": "testpass123",
            "name": "Test User"
        }
        
        result = self.run_test(
            "User Registration",
            "POST",
            "auth/register",
            200,
            data=reg_data
        )
        
        if result and result.get('token'):
            self.token = result['token']
            self.user_id = result.get('id')
        
        # Test login with admin credentials
        login_data = {
            "email": "admin@example.com",
            "password": "admin123"
        }
        
        result = self.run_test(
            "Admin Login",
            "POST",
            "auth/login",
            200,
            data=login_data
        )
        
        if result and result.get('token'):
            self.token = result['token']
            self.user_id = result.get('id')
        
        # Test protected route
        self.run_test(
            "Get Current User (/auth/me)",
            "GET",
            "auth/me",
            200
        )
        
        # Test logout
        self.run_test(
            "User Logout",
            "POST",
            "auth/logout",
            200
        )

    def test_holdings_crud(self):
        """Test holdings CRUD operations"""
        print("\n📊 Testing Holdings CRUD...")
        
        # Re-login for holdings tests
        login_data = {"email": "admin@example.com", "password": "admin123"}
        result = self.run_test("Re-login for Holdings", "POST", "auth/login", 200, data=login_data)
        if result and result.get('token'):
            self.token = result['token']
        
        # Add crypto holding
        crypto_data = {
            "asset_type": "crypto",
            "symbol": "BTC",
            "name": "Bitcoin",
            "quantity": 0.5,
            "average_cost": 45000,
            "current_price": 50000
        }
        
        crypto_result = self.run_test(
            "Add Crypto Holding",
            "POST",
            "holdings",
            200,
            data=crypto_data
        )
        
        crypto_id = crypto_result.get('id') if crypto_result else None
        
        # Add stock holding
        stock_data = {
            "asset_type": "stock",
            "symbol": "AAPL",
            "name": "Apple Inc",
            "quantity": 10,
            "average_cost": 150,
            "current_price": 175
        }
        
        stock_result = self.run_test(
            "Add Stock Holding",
            "POST",
            "holdings",
            200,
            data=stock_data
        )
        
        stock_id = stock_result.get('id') if stock_result else None
        
        # Get all holdings
        self.run_test(
            "Get All Holdings",
            "GET",
            "holdings",
            200
        )
        
        # Update holding
        if crypto_id:
            update_data = {"quantity": 0.75, "current_price": 52000}
            self.run_test(
                "Update Crypto Holding",
                "PUT",
                f"holdings/{crypto_id}",
                200,
                data=update_data
            )
        
        # Delete holding
        if stock_id:
            self.run_test(
                "Delete Stock Holding",
                "DELETE",
                f"holdings/{stock_id}",
                200
            )

    def test_price_endpoints(self):
        """Test price-related endpoints"""
        print("\n💰 Testing Price Endpoints...")
        
        # Get popular coins
        self.run_test(
            "Get Popular Coins",
            "GET",
            "prices/popular",
            200
        )
        
        # Get crypto prices
        self.run_test(
            "Get Crypto Prices (BTC,ETH)",
            "GET",
            "prices/crypto?symbols=BTC,ETH",
            200
        )
        
        # Search coins
        self.run_test(
            "Search Coins (bitcoin)",
            "GET",
            "prices/search?query=bitcoin",
            200
        )

    def test_dashboard_and_analytics(self):
        """Test dashboard and analytics endpoints"""
        print("\n📈 Testing Dashboard & Analytics...")
        
        # Get dashboard data
        self.run_test(
            "Get Dashboard Data",
            "GET",
            "dashboard",
            200
        )
        
        # Save snapshot
        self.run_test(
            "Save Portfolio Snapshot",
            "POST",
            "snapshots/save",
            200
        )
        
        # Get snapshots
        self.run_test(
            "Get Portfolio Snapshots",
            "GET",
            "snapshots",
            200
        )
        
        # Get analytics
        self.run_test(
            "Get Risk Analytics",
            "GET",
            "analytics",
            200
        )
        
        # Refresh prices
        self.run_test(
            "Refresh Crypto Prices",
            "POST",
            "holdings/refresh-prices",
            200
        )

    def test_exchange_import(self):
        """Test exchange import functionality"""
        print("\n🔄 Testing Exchange Import...")
        
        # Test with invalid credentials (should fail gracefully)
        exchange_data = {
            "exchange": "coinbase",
            "api_key": "invalid_key",
            "api_secret": "invalid_secret"
        }
        
        # This should return an error but not crash
        result = self.run_test(
            "Exchange Import (Invalid Credentials)",
            "POST",
            "exchange/fetch",
            400  # Expecting error for invalid credentials
        )

    def test_new_stock_features(self):
        """Test new stock price features"""
        print("\n📈 Testing New Stock Features...")
        
        # Test stock price endpoint
        self.run_test(
            "Get Stock Prices (AAPL,MSFT)",
            "GET",
            "prices/stock?symbols=AAPL,MSFT",
            200
        )
        
        # Test single stock price
        self.run_test(
            "Get Single Stock Price (AAPL)",
            "GET",
            "prices/stock?symbols=AAPL",
            200
        )

    def test_btc_benchmark(self):
        """Test BTC benchmark endpoint"""
        print("\n₿ Testing BTC Benchmark...")
        
        # Test BTC benchmark with default days
        self.run_test(
            "Get BTC Benchmark (30 days)",
            "GET",
            "prices/btc-benchmark?days=30",
            200
        )
        
        # Test BTC benchmark with custom days
        self.run_test(
            "Get BTC Benchmark (90 days)",
            "GET",
            "prices/btc-benchmark?days=90",
            200
        )

    def test_alerts_system(self):
        """Test alerts system"""
        print("\n🚨 Testing Alerts System...")
        
        # Get alerts (should work even if empty)
        self.run_test(
            "Get User Alerts",
            "GET",
            "alerts",
            200
        )
        
        # Check for new alerts
        self.run_test(
            "Check for New Alerts",
            "POST",
            "alerts/check",
            200
        )
        
        # Test dismiss alert with dummy ID (should handle gracefully)
        dismiss_data = {"alert_id": "dummy-alert-id"}
        self.run_test(
            "Dismiss Alert (dummy ID)",
            "POST",
            "alerts/dismiss",
            200,
            data=dismiss_data
        )

    def test_csv_import(self):
        """Test CSV import functionality"""
        print("\n📄 Testing CSV Import...")
        
        # Create a simple test CSV content (Coinbase format)
        csv_content = """Timestamp,Transaction Type,Asset,Quantity Transacted,Spot Price Currency,Spot Price at Transaction,Subtotal,Total,Fees,Notes
2024-01-01T10:00:00Z,Buy,BTC,0.001,USD,45000.00,45.00,45.50,0.50,Test transaction
2024-01-02T10:00:00Z,Buy,ETH,0.1,USD,3000.00,300.00,301.00,1.00,Test transaction"""
        
        # Write test CSV file
        import tempfile
        import os
        
        with tempfile.NamedTemporaryFile(mode='w', suffix='.csv', delete=False) as f:
            f.write(csv_content)
            csv_file_path = f.name
        
        try:
            # Test CSV import with file upload
            with open(csv_file_path, 'rb') as f:
                files = {'file': ('test.csv', f, 'text/csv')}
                headers = {}
                if self.token:
                    headers['Authorization'] = f'Bearer {self.token}'
                
                url = f"{self.base_url}/import/csv"
                response = requests.post(url, files=files, headers=headers, timeout=30)
                
                success = response.status_code == 200
                details = f"Status: {response.status_code}"
                
                if not success:
                    try:
                        error_data = response.json()
                        details += f", Response: {error_data}"
                    except:
                        details += f", Response: {response.text[:200]}"
                
                self.log_test("CSV Import (Coinbase format)", success, details)
                
        except Exception as e:
            self.log_test("CSV Import (Coinbase format)", False, f"Exception: {str(e)}")
        finally:
            # Clean up temp file
            try:
                os.unlink(csv_file_path)
            except:
                pass

    def run_all_tests(self):
        """Run all API tests"""
        print("🚀 Starting Crypto Portfolio API Tests...")
        print(f"Testing against: {self.base_url}")
        
        try:
            self.test_auth_flow()
            self.test_holdings_crud()
            self.test_price_endpoints()
            self.test_new_stock_features()  # NEW
            self.test_btc_benchmark()       # NEW
            self.test_alerts_system()       # NEW
            self.test_csv_import()          # NEW
            self.test_dashboard_and_analytics()
            self.test_exchange_import()
            
        except Exception as e:
            print(f"❌ Test suite failed with exception: {e}")
        
        # Print summary
        print(f"\n📊 Test Summary:")
        print(f"Tests Run: {self.tests_run}")
        print(f"Tests Passed: {self.tests_passed}")
        print(f"Tests Failed: {self.tests_run - self.tests_passed}")
        print(f"Success Rate: {(self.tests_passed/self.tests_run*100):.1f}%" if self.tests_run > 0 else "0%")
        
        return self.tests_passed == self.tests_run

def main():
    tester = CryptoPortfolioAPITester()
    success = tester.run_all_tests()
    
    # Save detailed results
    with open('/app/backend_test_results.json', 'w') as f:
        json.dump({
            "timestamp": datetime.now().isoformat(),
            "total_tests": tester.tests_run,
            "passed_tests": tester.tests_passed,
            "failed_tests": tester.tests_run - tester.tests_passed,
            "success_rate": (tester.tests_passed/tester.tests_run*100) if tester.tests_run > 0 else 0,
            "test_results": tester.test_results
        }, f, indent=2)
    
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())