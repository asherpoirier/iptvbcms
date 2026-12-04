import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { adminAPI } from '../api/api';
import { ArrowLeft, Users, Eye, Edit, Trash2, X, Mail, Calendar, ShoppingBag, Server as ServiceIcon, Search, ChevronLeft, ChevronRight, Plus, RefreshCw, CheckCircle, ChevronDown, ChevronUp, Filter, SlidersHorizontal } from 'lucide-react';
import { toast } from 'sonner';

export default function AdminCustomers() {
  const queryClient = useQueryClient();
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Filter & sort state
  const [statusFilter, setStatusFilter] = useState('all');
  const [accountFilter, setAccountFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');

  const { data: customers, isLoading } = useQuery({
    queryKey: ['admin-customers'],
    queryFn: async () => {
      const response = await adminAPI.getCustomers();
      return response.data;
    },
  });

  // Count active filters
  const activeFilterCount = (statusFilter !== 'all' ? 1 : 0) + (accountFilter !== 'all' ? 1 : 0) + (sortBy !== 'newest' ? 1 : 0);

  const clearFilters = () => {
    setStatusFilter('all');
    setAccountFilter('all');
    setSortBy('newest');
  };

  // Filter customers based on search term and filters
  const filteredCustomers = React.useMemo(() => {
    let result = customers || [];

    // Search filter
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      result = result.filter(customer =>
        customer.name.toLowerCase().includes(term) ||
        customer.email.toLowerCase().includes(term)
      );
    }

    // Status filter
    if (statusFilter === 'has_active') {
      result = result.filter(c => (c.services_count || 0) > 0);
    } else if (statusFilter === 'has_suspended') {
      result = result.filter(c => (c.services_count || 0) > 0);
    } else if (statusFilter === 'has_expired') {
      result = result.filter(c => (c.services_count || 0) > 0);
    } else if (statusFilter === 'no_services') {
      result = result.filter(c => (c.services_count || 0) === 0);
    }

    // Account filter
    if (accountFilter === 'email_linked') {
      result = result.filter(c => !c.email.endsWith('@panel.local') && c.email_verified === true);
    } else if (accountFilter === 'email_not_linked') {
      result = result.filter(c => c.email.endsWith('@panel.local'));
    } else if (accountFilter === 'panel_synced') {
      result = result.filter(c => c.created_via === 'panel_sync');
    } else if (accountFilter === 'registered') {
      result = result.filter(c => c.created_via === 'registration');
    }

    // Sort
    result = [...result].sort((a, b) => {
      switch (sortBy) {
        case 'oldest':
          return new Date(a.created_at) - new Date(b.created_at);
        case 'name_az':
          return a.name.localeCompare(b.name);
        case 'name_za':
          return b.name.localeCompare(a.name);
        case 'most_services':
          return (b.services_count || 0) - (a.services_count || 0);
        case 'most_orders':
          return (b.orders_count || 0) - (a.orders_count || 0);
        case 'newest':
        default:
          return new Date(b.created_at) - new Date(a.created_at);
      }
    });

    return result;
  }, [customers, searchTerm, statusFilter, accountFilter, sortBy]);

  // Pagination calculations
  const totalCustomers = filteredCustomers.length;
  const totalPages = Math.ceil(totalCustomers / pageSize);
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = startIndex + pageSize;
  const paginatedCustomers = filteredCustomers.slice(startIndex, endIndex);

  // Reset to page 1 when filters change
  React.useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, pageSize, statusFilter, accountFilter, sortBy]);

  const handleViewDetails = (customer) => {
    setSelectedCustomer(customer);
    setShowDetailsModal(true);
  };

  const handleEdit = (customer) => {
    setSelectedCustomer(customer);
    setShowEditModal(true);
  };

  const deleteMutation = useMutation({
    mutationFn: (id) => adminAPI.deleteCustomer(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['admin-customers']);
      toast.success('Customer deleted successfully!');
    },
    onError: (error) => {
      toast.error('Delete failed: ' + (error.response?.data?.detail || error.message));
    },
  });

  const handleDelete = (customer) => {
    if (window.confirm(`Delete customer "${customer.name}"?\n\nThis will permanently delete:\n- Customer account\n- All orders\n- All services\n- All invoices\n\nThis action cannot be undone!`)) {
      deleteMutation.mutate(customer.id);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-800">
      <header className="bg-white dark:bg-gray-900 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <Link to="/admin" className="flex items-center gap-2 text-gray-600 dark:text-gray-300 hover:text-blue-600">
            <ArrowLeft className="w-5 h-5" />
            Back to Dashboard
          </Link>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Customers</h1>
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
              Showing {paginatedCustomers.length} of {totalCustomers} customers
            </p>
          </div>
          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition font-semibold"
            data-testid="add-customer-btn"
          >
            <Plus className="w-5 h-5" />
            Add Customer
          </button>
        </div>

        {/* Search Bar */}
        <div className="mb-4">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
            <input
              type="text"
              placeholder="Search by name or email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:ring-2 focus:ring-blue-500"
              data-testid="customer-search-input"
            />
          </div>
        </div>

        {/* Filter Bar */}
        <div className="mb-6 bg-white dark:bg-gray-900 rounded-lg shadow px-4 py-3" data-testid="filter-bar">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 text-sm font-medium text-gray-600 dark:text-gray-400">
              <SlidersHorizontal className="w-4 h-4" />
              Filters
              {activeFilterCount > 0 && (
                <span className="inline-flex items-center justify-center w-5 h-5 text-xs font-bold text-white bg-blue-600 rounded-full" data-testid="active-filter-count">
                  {activeFilterCount}
                </span>
              )}
            </div>

            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-blue-500"
              data-testid="status-filter"
            >
              <option value="all">All Statuses</option>
              <option value="has_active">Has Active Services</option>
              <option value="has_suspended">Has Suspended Services</option>
              <option value="has_expired">Has Expired Services</option>
              <option value="no_services">No Services</option>
            </select>

            {/* Account Filter */}
            <select
              value={accountFilter}
              onChange={(e) => setAccountFilter(e.target.value)}
              className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-blue-500"
              data-testid="account-filter"
            >
              <option value="all">All Accounts</option>
              <option value="email_linked">Email Linked</option>
              <option value="email_not_linked">Email Not Linked</option>
              <option value="panel_synced">Panel Synced</option>
              <option value="registered">Registered</option>
            </select>

            {/* Sort By */}
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-blue-500"
              data-testid="sort-by"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="name_az">Name A-Z</option>
              <option value="name_za">Name Z-A</option>
              <option value="most_services">Most Services</option>
              <option value="most_orders">Most Orders</option>
            </select>

            {/* Clear Filters */}
            {activeFilterCount > 0 && (
              <button
                onClick={clearFilters}
                className="flex items-center gap-1 px-3 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition"
                data-testid="clear-filters-btn"
              >
                <X className="w-4 h-4" />
                Clear Filters
              </button>
            )}
          </div>
        </div>

        {isLoading ? (
          <div className="text-center py-12 dark:text-white">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          </div>
        ) : (
          <>
            <div className="bg-white dark:bg-gray-900 rounded-lg shadow overflow-hidden">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50 dark:bg-gray-800">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Name</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Email</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Services</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Orders</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Joined</th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">Actions</th>
                  </tr>
                </thead>
                <tbody className="bg-white dark:bg-gray-900 divide-y divide-gray-200 dark:divide-gray-700">
                  {paginatedCustomers.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="px-6 py-12 text-center text-gray-500 dark:text-gray-400">
                        No customers found matching your search
                      </td>
                    </tr>
                  ) : (
                    paginatedCustomers.map((customer) => (
                      <tr key={customer.id} className="hover:bg-gray-50 dark:hover:bg-gray-800">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="font-medium text-gray-900 dark:text-white">{customer.name}</div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-300">
                          {customer.email}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                          {customer.services_count || 0}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                          {customer.orders_count || 0}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-300">
                          {new Date(customer.created_at).toLocaleDateString()}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                          <div className="flex justify-end gap-2">
                            <button
                              onClick={() => handleViewDetails(customer)}
                              className="p-2 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900 rounded-lg transition"
                              title="View Details"
                              data-testid={`view-customer-${customer.id}`}
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleEdit(customer)}
                              className="p-2 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition"
                              title="Edit"
                              data-testid={`edit-customer-${customer.id}`}
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDelete(customer)}
                              className="p-2 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900 rounded-lg transition"
                              title="Delete"
                              data-testid={`delete-customer-${customer.id}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls */}
            {totalCustomers > 0 && (
              <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-4 bg-white dark:bg-gray-900 rounded-lg shadow px-6 py-4">
                {/* Page Size Selector */}
                <div className="flex items-center gap-3">
                  <span className="text-sm text-gray-600 dark:text-gray-400">Show</span>
                  <select
                    value={pageSize}
                    onChange={(e) => setPageSize(Number(e.target.value))}
                    className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-blue-500"
                  >
                    <option value={10}>10</option>
                    <option value={15}>15</option>
                    <option value={20}>20</option>
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                  </select>
                  <span className="text-sm text-gray-600 dark:text-gray-400">per page</span>
                </div>

                {/* Page Info */}
                <div className="text-sm text-gray-600 dark:text-gray-400">
                  Page {currentPage} of {totalPages} ({totalCustomers} total customers)
                </div>

                {/* Page Navigation */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setCurrentPage(1)}
                    disabled={currentPage === 1}
                    className="px-3 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    First
                  </button>
                  <button
                    onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                    disabled={currentPage === 1}
                    className="p-2 text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  
                  {/* Page Numbers */}
                  <div className="flex items-center gap-1">
                    {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                      let pageNum;
                      if (totalPages <= 5) {
                        pageNum = i + 1;
                      } else if (currentPage <= 3) {
                        pageNum = i + 1;
                      } else if (currentPage >= totalPages - 2) {
                        pageNum = totalPages - 4 + i;
                      } else {
                        pageNum = currentPage - 2 + i;
                      }
                      
                      return (
                        <button
                          key={pageNum}
                          onClick={() => setCurrentPage(pageNum)}
                          className={`w-10 h-10 text-sm font-medium rounded-lg transition ${
                            currentPage === pageNum
                              ? 'bg-blue-600 text-white'
                              : 'text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700'
                          }`}
                        >
                          {pageNum}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                    disabled={currentPage === totalPages}
                    className="p-2 text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                  <button
                    onClick={() => setCurrentPage(totalPages)}
                    disabled={currentPage === totalPages}
                    className="px-3 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Last
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* Customer Details Modal */}
      {showDetailsModal && selectedCustomer && (
        <CustomerDetailsModal
          customer={selectedCustomer}
          onClose={() => {
            setShowDetailsModal(false);
            setSelectedCustomer(null);
          }}
        />
      )}

      {/* Edit Customer Modal */}
      {showEditModal && selectedCustomer && (
        <EditCustomerModal
          customer={selectedCustomer}
          onClose={() => {
            setShowEditModal(false);
            setSelectedCustomer(null);
          }}
          onSuccess={() => {
            queryClient.invalidateQueries(['admin-customers']);
            setShowEditModal(false);
            setSelectedCustomer(null);
          }}
        />
      )}

      {/* Create Customer Modal */}
      {showCreateModal && (
        <CreateCustomerModal
          onClose={() => setShowCreateModal(false)}
          onSuccess={() => {
            queryClient.invalidateQueries(['admin-customers']);
            setShowCreateModal(false);
          }}
        />
      )}
    </div>
  );
}

// Customer Details Modal Component
function CustomerDetailsModal({ customer, onClose }) {
  const [showManualServiceModal, setShowManualServiceModal] = useState(false);
  const [expandedOrders, setExpandedOrders] = useState({});
  const queryClient = useQueryClient();
  
  const { data, isLoading } = useQuery({
    queryKey: ['customer-details', customer.id],
    queryFn: async () => {
      const response = await adminAPI.getCustomerDetails(customer.id);
      return response.data;
    },
  });

  const refreshGhostApk = useMutation({
    mutationFn: (serviceId) => adminAPI.refreshGhostApkCode(serviceId),
    onSuccess: (res) => {
      toast.success(`GhostAPK pin: ${res.data.ghostapk_code}`);
      queryClient.invalidateQueries(['customer-details', customer.id]);
    },
    onError: (err) => toast.error(err.response?.data?.detail || 'Failed to fetch GhostAPK pin'),
  });

  const toggleOrder = (orderId) => {
    setExpandedOrders(prev => ({ ...prev, [orderId]: !prev[orderId] }));
  };

  // Build order-to-services mapping
  const orderServicesMap = React.useMemo(() => {
    if (!data) return { orderMap: {}, orphanServices: [] };
    const orderMap = {};
    const linkedServiceIds = new Set();

    (data.orders || []).forEach(order => {
      const linkedServices = (data.services || []).filter(s => s.order_id === order.id);
      orderMap[order.id] = linkedServices;
      linkedServices.forEach(s => linkedServiceIds.add(s.id));
    });

    const orphanServices = (data.services || []).filter(s => !linkedServiceIds.has(s.id));
    return { orderMap, orphanServices };
  }, [data]);

  const renderServiceCard = (service) => (
    <div key={service.id} className="bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg p-3 ml-4">
      <div className="flex justify-between items-start">
        <div className="space-y-1">
          <p className="font-semibold text-gray-900 dark:text-white text-sm">{service.product_name}</p>
          <p className="text-xs text-gray-600 dark:text-gray-300">
            Username: <span className="font-mono bg-gray-100 dark:bg-gray-700 px-1.5 py-0.5 rounded">{service.xtream_username}</span>
          </p>
          <p className="text-xs text-gray-600 dark:text-gray-300">
            Password: <span className="font-mono bg-gray-100 dark:bg-gray-700 px-1.5 py-0.5 rounded">{service.xtream_password}</span>
          </p>
          {service.expiry_date && (
            <p className="text-xs text-gray-600 dark:text-gray-300">
              Expires: {new Date(service.expiry_date).toLocaleDateString()}
            </p>
          )}
          {(service.panel_type === 'xtream' || service.panel_type === 'ghostpanel') && service.account_type !== 'reseller' && (
            <p className="text-xs text-gray-600 dark:text-gray-300 flex items-center gap-2" data-testid={`admin-ghostapk-row-${service.id}`}>
              GhostAPK Pin:{' '}
              {service.ghostapk_code ? (
                <span className="font-mono font-semibold tracking-[0.2em] text-violet-700 dark:text-violet-300">{service.ghostapk_code}</span>
              ) : (
                <span className="text-gray-400 italic">none</span>
              )}
              <button
                onClick={() => refreshGhostApk.mutate(service.id)}
                disabled={refreshGhostApk.isPending}
                title="Fetch GhostAPK pin from panel"
                className="text-gray-400 hover:text-violet-600 disabled:opacity-50"
                data-testid={`admin-ghostapk-refresh-${service.id}`}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshGhostApk.isPending && refreshGhostApk.variables === service.id ? 'animate-spin' : ''}`} />
              </button>
            </p>
          )}
        </div>
        <span className={`px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${
          service.status === 'active' ? 'bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200' :
          service.status === 'suspended' ? 'bg-yellow-100 dark:bg-yellow-900 text-yellow-800 dark:text-yellow-200' :
          'bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-200'
        }`}>
          {service.status}
        </span>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-gray-900 rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-6 py-4 flex justify-between items-center">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Customer Details</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
            <X className="w-6 h-6" />
          </button>
        </div>

        {isLoading ? (
          <div className="p-12 text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          </div>
        ) : (
          <div className="p-6 space-y-6">
            {/* Customer Info */}
            <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-6">
              <h3 className="text-lg font-semibold mb-4 flex items-center gap-2 text-gray-900 dark:text-white">
                <Users className="w-5 h-5" />
                Customer Information
              </h3>
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Name</p>
                  <p className="font-semibold text-gray-900 dark:text-white">{data?.customer.name}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Email</p>
                  <p className="font-semibold text-gray-900 dark:text-white">{data?.customer.email}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Customer ID</p>
                  <p className="font-mono text-sm text-gray-900 dark:text-white">{data?.customer.id}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Joined Date</p>
                  <p className="font-semibold text-gray-900 dark:text-white">
                    {new Date(data?.customer.created_at).toLocaleDateString()}
                  </p>
                </div>
              </div>
              <div className="mt-4">
                <button
                  onClick={() => {
                    const newPassword = prompt('Enter new password for customer:');
                    if (newPassword && newPassword.length >= 6) {
                      adminAPI.changeCustomerPassword(customer.id, newPassword)
                        .then(() => toast.success('Password changed successfully!'))
                        .catch(err => toast.error('Failed to change password: ' + (err.response?.data?.detail || err.message)));
                    } else if (newPassword) {
                      toast.error('Password must be at least 6 characters');
                    }
                  }}
                  className="px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 text-sm font-semibold"
                >
                  Change Password
                </button>
              </div>
            </div>

            {/* Active Services Section */}
            <div>
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-semibold flex items-center gap-2 text-gray-900 dark:text-white">
                  <ServiceIcon className="w-5 h-5" />
                  Services ({data?.services?.length || 0})
                </h3>
                <button
                  onClick={() => setShowManualServiceModal(true)}
                  className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 text-sm"
                >
                  <Plus className="w-4 h-4" />
                  Add Service
                </button>
              </div>
              {data?.services?.length > 0 ? (
                <div className="space-y-2">
                  {data.services.map(service => renderServiceCard(service))}
                </div>
              ) : (
                <p className="text-gray-500 dark:text-gray-400 text-sm">No active services</p>
              )}
            </div>

            {/* Order History Section */}
            <div>
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-semibold flex items-center gap-2 text-gray-900 dark:text-white">
                  <ShoppingBag className="w-5 h-5" />
                  Order History ({data?.orders?.length || 0})
                </h3>
              </div>
              {data?.orders?.length > 0 ? (
                <div className="space-y-2">
                  {data.orders.map((order) => {
                    const isExpanded = expandedOrders[order.id] !== false;
                    const isRenewal = order.items?.some(i => i.is_renewal || i.is_extend) || (order.order_type === 'renewal');
                    return (
                      <div key={order.id} className="bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg overflow-hidden">
                        <button
                          onClick={() => toggleOrder(order.id)}
                          className="w-full px-4 py-3 flex items-center justify-between hover:bg-gray-50 dark:hover:bg-gray-600 transition"
                        >
                          <div className="flex items-center gap-3">
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4 text-gray-400" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-gray-400" />
                            )}
                            <div className="text-left">
                              <p className="font-semibold text-gray-900 dark:text-white text-sm">
                                Order #{order.id.slice(-8)}
                                {isRenewal && <span className="ml-2 text-xs text-blue-600 dark:text-blue-400 font-normal">(Renewal)</span>}
                              </p>
                              <p className="text-xs text-gray-500 dark:text-gray-400">
                                {new Date(order.created_at).toLocaleDateString()} — ${order.total}
                                {order.items?.length > 0 && (
                                  <span> — {order.items.map(i => i.product_name).join(', ')}</span>
                                )}
                              </p>
                            </div>
                          </div>
                          <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                            order.status === 'paid' ? 'bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200' :
                            order.status === 'pending' ? 'bg-yellow-100 dark:bg-yellow-900 text-yellow-800 dark:text-yellow-200' :
                            order.status === 'cancelled' ? 'bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-200' :
                            'bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-200'
                          }`}>
                            {order.status}
                          </span>
                        </button>
                        {isExpanded && order.items?.length > 0 && (
                          <div className="border-t border-gray-200 dark:border-gray-600 px-4 py-3 bg-gray-50/50 dark:bg-gray-800/50">
                            <table className="w-full text-xs">
                              <thead>
                                <tr className="text-gray-500 dark:text-gray-400">
                                  <th className="text-left pb-1">Product</th>
                                  <th className="text-right pb-1">Term</th>
                                  <th className="text-right pb-1">Price</th>
                                </tr>
                              </thead>
                              <tbody>
                                {order.items.map((item, idx) => (
                                  <tr key={idx} className="text-gray-700 dark:text-gray-300">
                                    <td className="py-0.5">{item.product_name}</td>
                                    <td className="text-right py-0.5">{item.term_months ? `${item.term_months} mo` : '—'}</td>
                                    <td className="text-right py-0.5">${item.price?.toFixed(2) || '0.00'}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-gray-500 dark:text-gray-400 text-sm">No orders</p>
              )}
            </div>
          </div>
        )}
      </div>
      
      {/* Manual Service Creation Modal */}
      {showManualServiceModal && (
        <ManualServiceModal
          customer={customer}
          onClose={() => setShowManualServiceModal(false)}
          onSuccess={() => {
            setShowManualServiceModal(false);
            // Refresh customer details
            window.location.reload();
          }}
        />
      )}
    </div>
  );
}

// Edit Customer Modal Component
function EditCustomerModal({ customer, onClose, onSuccess }) {
  const [formData, setFormData] = useState({
    name: customer.name,
    email: customer.email,
  });

  const updateMutation = useMutation({
    mutationFn: (data) => adminAPI.updateCustomer(customer.id, data),
    onSuccess: () => {
      toast.success('Customer updated successfully!');
      onSuccess();
    },
    onError: (error) => {
      toast.error('Update failed: ' + (error.response?.data?.detail || error.message));
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    updateMutation.mutate(formData);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-gray-900 rounded-lg shadow-xl max-w-2xl w-full">
        <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-6 py-4 flex justify-between items-center">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Edit Customer</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
            <X className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Name *
            </label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
              data-testid="edit-customer-name"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Email *
            </label>
            <input
              type="email"
              required
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
              data-testid="edit-customer-email"
            />
          </div>

          <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4">
            <p className="text-sm text-yellow-800 dark:text-yellow-200">
              <strong>Note:</strong> Password reset functionality can be added separately via email reset link.
            </p>
          </div>

          <div className="flex gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-6 py-3 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={updateMutation.isLoading}
              className="flex-1 bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 font-semibold disabled:opacity-50"
              data-testid="save-customer-btn"
            >
              {updateMutation.isLoading ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// Manual Service Creation Modal
function ManualServiceModal({ customer, onClose, onSuccess }) {
  const [accountTypeFilter, setAccountTypeFilter] = useState('subscriber');
  const [panelFilter, setPanelFilter] = useState('all');
  const [selectedProduct, setSelectedProduct] = useState('');

  // Fetch products
  const { data: allProducts } = useQuery({
    queryKey: ['admin-products'],
    queryFn: async () => {
      const response = await adminAPI.getProducts();
      return response.data;
    },
  });

  // Fetch settings for panel names
  const { data: settings } = useQuery({
    queryKey: ['admin-settings'],
    queryFn: async () => {
      const response = await adminAPI.getSettings();
      return response.data;
    },
  });

  // Get panel list
  const xtreamPanels = settings?.xtream?.panels || [];
  const xuionePanels = settings?.xuione?.panels || [];
  const allPanels = [
    ...xtreamPanels.map((p, i) => ({ ...p, type: 'xtream', index: i, label: `${p.name} (XtreamUI)` })),
    ...xuionePanels.map((p, i) => ({ ...p, type: 'xuione', index: i, label: `${p.name} (XuiOne)` }))
  ];

  // Filter products based on selections
  const filteredProducts = React.useMemo(() => {
    if (!allProducts) return [];
    
    let filtered = allProducts.filter(p => p.account_type === accountTypeFilter);
    
    if (panelFilter !== 'all') {
      const [panelType, panelIndex] = panelFilter.split('-');
      filtered = filtered.filter(p => 
        (p.panel_type || 'xtream') === panelType && p.panel_index === parseInt(panelIndex)
      );
    }
    
    return filtered;
  }, [allProducts, accountTypeFilter, panelFilter]);

  const createMutation = useMutation({
    mutationFn: (data) => adminAPI.createManualService(data),
    onSuccess: () => {
      toast.success('Service created successfully! Provisioning in background...');
      onSuccess();
    },
    onError: (error) => {
      toast.error('Failed to create service: ' + (error.response?.data?.detail || error.message));
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    
    if (!selectedProduct) {
      toast.error('Please select a product');
      return;
    }
    
    const product = allProducts?.find(p => p.id === selectedProduct);
    const termMonths = 1; // Can be enhanced to read from product
    
    createMutation.mutate({
      user_id: customer.id,
      product_id: selectedProduct,
      term_months: termMonths
    });
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[60] p-4">
      <div className="bg-white dark:bg-gray-900 rounded-lg shadow-xl max-w-md w-full">
        <div className="sticky top-0 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-6 py-4 flex justify-between items-center">
          <h3 className="text-xl font-bold text-gray-900 dark:text-white">Add Service Manually</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
            <X className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
            <p className="text-sm text-blue-800 dark:text-blue-200">
              <strong>Customer:</strong> {customer.name} ({customer.email})
            </p>
          </div>

          {/* Account Type Filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Service Type *
            </label>
            <select
              value={accountTypeFilter}
              onChange={(e) => {
                setAccountTypeFilter(e.target.value);
                setSelectedProduct(''); // Reset product selection
              }}
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
            >
              <option value="subscriber">Subscriber Service</option>
              <option value="reseller">Reseller Package</option>
            </select>
          </div>

          {/* Panel Filter */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Panel
            </label>
            <select
              value={panelFilter}
              onChange={(e) => {
                setPanelFilter(e.target.value);
                setSelectedProduct(''); // Reset product selection
              }}
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
            >
              <option value="all">All Panels</option>
              {allPanels.map((panel, idx) => (
                <option key={idx} value={`${panel.type}-${panel.index}`}>
                  {panel.label}
                </option>
              ))}
            </select>
          </div>

          {/* Product Selection */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Product *
            </label>
            <select
              required
              value={selectedProduct}
              onChange={(e) => setSelectedProduct(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
            >
              <option value="">Select a product...</option>
              {filteredProducts?.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name}
                </option>
              ))}
            </select>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              {filteredProducts?.length || 0} products available
            </p>
          </div>

          <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4">
            <p className="text-sm text-yellow-800 dark:text-yellow-200">
              <strong>Note:</strong> Service will be provisioned with the duration and settings defined by the selected product.
            </p>
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-6 py-3 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createMutation.isLoading}
              className="flex-1 bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 font-semibold disabled:opacity-50"
            >
              {createMutation.isLoading ? 'Creating...' : 'Create Service'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// Create Customer Modal Component
function CreateCustomerModal({ onClose, onSuccess }) {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: ''
  });
  const [showPassword, setShowPassword] = useState(false);
  const [createdCustomer, setCreatedCustomer] = useState(null);

  const createMutation = useMutation({
    mutationFn: (data) => adminAPI.createCustomer(data),
    onSuccess: (response) => {
      setCreatedCustomer(response.data.customer);
    },
    onError: (error) => {
      toast.error('Failed to create customer: ' + (error.response?.data?.detail || error.message));
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    
    if (formData.password.length < 6) {
      toast.error('Password must be at least 6 characters');
      return;
    }
    
    createMutation.mutate(formData);
  };

  const generatePassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    let password = '';
    for (let i = 0; i < 10; i++) {
      password += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setFormData({ ...formData, password });
  };

  // If customer was created, show success view
  if (createdCustomer) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white dark:bg-gray-900 rounded-lg shadow-xl max-w-md w-full">
          <div className="bg-green-600 text-white px-6 py-4 rounded-t-lg flex justify-between items-center">
            <h3 className="text-xl font-bold flex items-center gap-2">
              <CheckCircle className="w-6 h-6" />
              Customer Created
            </h3>
            <button onClick={onSuccess} className="text-white hover:text-gray-200">
              <X className="w-6 h-6" />
            </button>
          </div>

          <div className="p-6 space-y-4">
            <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4 space-y-3">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Name</p>
                <p className="font-semibold text-gray-900 dark:text-white">{createdCustomer.name}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Email</p>
                <p className="font-semibold text-gray-900 dark:text-white">{createdCustomer.email}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Referral Code</p>
                <p className="font-mono font-semibold text-gray-900 dark:text-white">{createdCustomer.referral_code}</p>
              </div>
            </div>

            <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
              <p className="text-sm text-blue-800 dark:text-blue-200">
                <strong>Note:</strong> The customer&apos;s email has been pre-verified. They can login immediately using the password you set.
              </p>
            </div>

            <button
              onClick={onSuccess}
              className="w-full bg-blue-600 text-white py-3 rounded-lg hover:bg-blue-700 font-semibold"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-gray-900 rounded-lg shadow-xl max-w-md w-full">
        <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-6 py-4 flex justify-between items-center">
          <h3 className="text-xl font-bold text-gray-900 dark:text-white">Add New Customer</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
            <X className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Full Name *
            </label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="John Doe"
              className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
              data-testid="create-customer-name"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Email Address *
            </label>
            <input
              type="email"
              required
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              placeholder="john@example.com"
              className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
              data-testid="create-customer-email"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Password *
            </label>
            <div className="flex gap-2">
              <input
                type={showPassword ? "text" : "password"}
                required
                minLength={6}
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                placeholder="Min 6 characters"
                className="flex-1 px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                data-testid="create-customer-password"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
            <div className="mt-2">
              <button
                type="button"
                onClick={generatePassword}
                className="text-sm text-blue-600 dark:text-blue-400 hover:underline"
              >
                Generate random password
              </button>
            </div>
          </div>

          <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-4">
            <p className="text-sm text-gray-600 dark:text-gray-400">
              <strong>What happens:</strong>
            </p>
            <ul className="text-sm text-gray-600 dark:text-gray-400 mt-2 list-disc list-inside space-y-1">
              <li>Customer account will be created immediately</li>
              <li>Email will be pre-verified (no verification needed)</li>
              <li>Customer can login using these credentials</li>
              <li>You can add services to their account after creation</li>
            </ul>
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-6 py-3 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="flex-1 bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 font-semibold disabled:opacity-50 flex items-center justify-center gap-2"
              data-testid="create-customer-submit"
            >
              {createMutation.isPending ? (
                <>
                  <RefreshCw className="w-5 h-5 animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  <Plus className="w-5 h-5" />
                  Create Customer
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
