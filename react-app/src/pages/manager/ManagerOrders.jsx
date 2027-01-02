import React, { useState, useEffect } from 'react';
import { db } from '../../firebase';
import { ref, onValue, update, push, set } from "../../services/supabaseDb";
import toast from 'react-hot-toast';
import { useLanguage } from '../../contexts/LanguageContext';
import Modal from '../../components/Modal';
import { Badge, Button, Card, EmptyState, Skeleton, StatCard } from '../../components/ui';

export default function ManagerOrders() {
    const { language } = useLanguage();
    const isAr = language === 'ar';

    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedOrder, setSelectedOrder] = useState(null);
    const [filterStatus, setFilterStatus] = useState('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [inventory, setInventory] = useState([]);
    const [actionLoading, setActionLoading] = useState(false);

    useEffect(() => {
        const unsubOrders = onValue(ref(db, 'pharmacyOrders'), (snap) => {
            if (snap.exists()) {
                const list = [];
                snap.forEach((child) => list.push({ id: child.key, ...child.val() }));
                setOrders(list.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)));
            } else {
                setOrders([]);
            }
            setLoading(false);
        });

        const unsubInv = onValue(ref(db, 'inventory'), (snap) => {
            if (snap.exists()) {
                const list = [];
                snap.forEach((child) => list.push({ id: child.key, ...child.val() }));
                setInventory(list);
            }
        });

        return () => {
            unsubOrders();
            unsubInv();
        };
    }, []);

    const updateOrderStatus = async (orderId, newStatus, order) => {
        setActionLoading(true);
        try {
            if (newStatus === 'processing') {
                const updates = {};
                const missingMeds = [];

                for (const med of order.medications || []) {
                    const invItem = inventory.find((i) => i.name.toLowerCase() === med.name.toLowerCase());
                    if (invItem && invItem.stock > 0) {
                        updates[`inventory/${invItem.id}/stock`] = invItem.stock - 1;
                    } else {
                        missingMeds.push(med.name);
                    }
                }

                if (
                    missingMeds.length > 0 &&
                    !window.confirm(
                        isAr
                            ? `الأدوية التالية غير متوفرة في المخزون: (${missingMeds.join(', ')}). هل تريد الاستمرار وتجهيز المتاح فقط؟`
                            : `Out of stock: (${missingMeds.join(', ')}). Continue processing available items only?`
                    )
                ) {
                    setActionLoading(false);
                    return;
                }

                if (Object.keys(updates).length > 0) {
                    await update(ref(db), updates);
                }
            }

            await update(ref(db, `pharmacyOrders/${orderId}`), {
                status: newStatus,
                updatedAt: new Date().toISOString(),
            });

            const statusLabels = {
                processing: isAr ? 'جاري تجهيز طلبك' : 'Your order is being prepared',
                delivered: isAr ? 'تم توصيل طلبك بنجاح' : 'Your order has been delivered',
                cancelled: isAr ? 'تم إلغاء طلبك' : 'Your order was cancelled',
            };

            await set(push(ref(db, 'notifications')), {
                userId: order.patientId,
                title: statusLabels[newStatus] || (isAr ? 'تحديث حالة الطلب' : 'Order Update'),
                message: `#${orderId.slice(-6).toUpperCase()} — ${statusLabels[newStatus] || newStatus}`,
                date: new Date().toISOString(),
                isRead: false,
                type: 'order_update',
                orderId,
            });

            if (selectedOrder?.id === orderId) {
                setSelectedOrder((prev) => ({ ...prev, status: newStatus }));
            }
            toast.success(isAr ? 'تم تحديث حالة الطلب' : 'Order status updated');
        } catch (err) {
            console.error('Failed to update order:', err);
            toast.error(isAr ? 'حدث خطأ أثناء تحديث حالة الطلب' : 'Failed to update order status');
        } finally {
            setActionLoading(false);
        }
    };

    const handleQuickAddStock = async (medName) => {
        try {
            const invItem = inventory.find((i) => i.name.toLowerCase() === medName.toLowerCase());
            if (invItem) {
                await update(ref(db, `inventory/${invItem.id}`), { stock: invItem.stock + 10 });
            } else {
                await set(push(ref(db, 'inventory')), { name: medName, category: isAr ? 'أدوية' : 'Medications', stock: 10 });
            }
            toast.success(isAr ? `تم إضافة 10 وحدات من ${medName} للمخزون` : `Added 10 units of ${medName} to stock`);
        } catch (err) {
            console.error(err);
            toast.error(isAr ? 'تعذر تحديث المخزون' : 'Failed to restock');
        }
    };

    const getStatusBadge = (status) => {
        switch (status) {
            case 'pending':
                return <Badge variant="warning">{isAr ? 'قيد الانتظار' : 'Pending'}</Badge>;
            case 'processing':
                return <Badge variant="primary">{isAr ? 'جاري التجهيز' : 'Processing'}</Badge>;
            case 'delivered':
                return <Badge variant="success">{isAr ? 'تم التوصيل' : 'Delivered'}</Badge>;
            case 'cancelled':
                return <Badge variant="destructive">{isAr ? 'ملغي' : 'Cancelled'}</Badge>;
            default:
                return <Badge variant="neutral">{isAr ? 'غير محدد' : 'Unknown'}</Badge>;
        }
    };

    const filteredOrders = orders.filter((o) => {
        const matchesStatus = filterStatus === 'all' || o.status === filterStatus;
        const matchesSearch =
            (o.patientName || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
            (o.id || '').toLowerCase().includes(searchQuery.toLowerCase());
        return matchesStatus && matchesSearch;
    });

    const stats = {
        total: orders.length,
        pending: orders.filter((o) => o.status === 'pending').length,
        processing: orders.filter((o) => o.status === 'processing').length,
        delivered: orders.filter((o) => o.status === 'delivered').length,
    };

    const tabs = [
        { key: 'all', label: isAr ? 'الكل' : 'All' },
        { key: 'pending', label: isAr ? 'بانتظار' : 'Pending' },
        { key: 'processing', label: isAr ? 'جاري التجهيز' : 'Processing' },
        { key: 'delivered', label: isAr ? 'تم التوصيل' : 'Delivered' },
        { key: 'cancelled', label: isAr ? 'ملغي' : 'Cancelled' },
    ];

    return (
        <div className="space-y-6 pb-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                        {isAr ? 'إدارة طلبات الصيدلية' : 'Pharmacy Orders'}
                    </h1>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                        {isAr ? 'متابعة طلبات توصيل الأدوية وتحديث حالاتها.' : 'Track medication delivery requests and update fulfillment status.'}
                    </p>
                </div>

                <div className="relative w-full sm:w-80">
                    <span className="material-symbols-outlined text-[20px] absolute start-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" aria-hidden="true">
                        search
                    </span>
                    <input
                        type="text"
                        placeholder={isAr ? 'ابحث باسم المريض أو رقم الطلب...' : 'Search by patient name or order ID...'}
                        aria-label={isAr ? 'بحث في الطلبات' : 'Search orders'}
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full h-11 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl ps-11 pe-4 text-sm focus:border-cyan-600 focus:ring-2 focus:ring-cyan-600/20 outline-none transition-colors text-slate-900 dark:text-white shadow-xs"
                    />
                </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard icon="inventory_2" label={isAr ? 'إجمالي الطلبات' : 'Total Orders'} value={stats.total} accent="slate" loading={loading} />
                <StatCard icon="pending_actions" label={isAr ? 'بانتظار المعالجة' : 'Pending'} value={stats.pending} accent="amber" loading={loading} />
                <StatCard icon="conveyor_belt" label={isAr ? 'جاري التجهيز' : 'Processing'} value={stats.processing} accent="cyan" loading={loading} />
                <StatCard icon="task_alt" label={isAr ? 'تم التوصيل' : 'Delivered'} value={stats.delivered} accent="emerald" loading={loading} />
            </div>

            {/* Filter Tabs */}
            <div className="flex items-center gap-1.5 flex-wrap">
                {tabs.map((tab) => (
                    <button
                        key={tab.key}
                        type="button"
                        onClick={() => setFilterStatus(tab.key)}
                        className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors border ${
                            filterStatus === tab.key
                                ? 'bg-cyan-700 text-white border-cyan-700'
                                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                    >
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Orders Table */}
            <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-start min-w-[760px]">
                        <thead>
                            <tr className="bg-slate-50/80 dark:bg-slate-800/40 text-slate-500 dark:text-slate-400 text-xs font-semibold border-b border-slate-100 dark:border-slate-800">
                                <th className="px-6 py-3.5 text-start">{isAr ? 'رقم الطلب' : 'Order ID'}</th>
                                <th className="px-6 py-3.5 text-start">{isAr ? 'المريض' : 'Patient'}</th>
                                <th className="px-6 py-3.5 text-start">{isAr ? 'الأدوية' : 'Medications'}</th>
                                <th className="px-6 py-3.5 text-start">{isAr ? 'العنوان' : 'Address'}</th>
                                <th className="px-6 py-3.5 text-start">{isAr ? 'الحالة' : 'Status'}</th>
                                <th className="px-6 py-3.5 text-end">{isAr ? 'الإجراء' : 'Action'}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {loading ? (
                                Array.from({ length: 3 }).map((_, i) => (
                                    <tr key={i}>
                                        <td className="px-6 py-4"><Skeleton className="h-5 w-20" /></td>
                                        <td className="px-6 py-4"><Skeleton className="h-5 w-32" /></td>
                                        <td className="px-6 py-4"><Skeleton className="h-5 w-40" /></td>
                                        <td className="px-6 py-4"><Skeleton className="h-5 w-28" /></td>
                                        <td className="px-6 py-4"><Skeleton className="h-6 w-20" /></td>
                                        <td className="px-6 py-4"><Skeleton className="h-9 w-24 ms-auto" /></td>
                                    </tr>
                                ))
                            ) : filteredOrders.length === 0 ? (
                                <tr>
                                    <td colSpan={6}>
                                        <EmptyState
                                            icon="local_pharmacy"
                                            title={isAr ? 'لا توجد طلبات مطابقة' : 'No matching orders'}
                                            description={
                                                isAr
                                                    ? 'ستظهر طلبات توصيل الأدوية من المرضى هنا تلقائياً.'
                                                    : 'Patient medication delivery orders will appear here.'
                                            }
                                        />
                                    </td>
                                </tr>
                            ) : (
                                filteredOrders.map((order) => (
                                    <tr key={order.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                                        <td className="px-6 py-4 tabular-nums">
                                            <p className="text-sm font-bold text-slate-900 dark:text-white">
                                                #{order.id.slice(-6).toUpperCase()}
                                            </p>
                                            <p className="text-xs text-slate-400">{order.date}</p>
                                        </td>
                                        <td className="px-6 py-4 text-sm font-bold text-slate-900 dark:text-white">
                                            {order.patientName}
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex flex-wrap gap-1.5">
                                                {order.medications?.slice(0, 3).map((med, i) => (
                                                    <Badge key={i} variant="primary">{med.name}</Badge>
                                                ))}
                                                {order.medications?.length > 3 && (
                                                    <Badge variant="neutral">+{order.medications.length - 3}</Badge>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-xs text-slate-500 dark:text-slate-400 max-w-[160px] truncate">
                                            {order.address || '--'}
                                        </td>
                                        <td className="px-6 py-4">{getStatusBadge(order.status)}</td>
                                        <td className="px-6 py-4 text-end">
                                            <Button size="sm" onClick={() => setSelectedOrder(order)}>
                                                {isAr ? 'إدارة الطلب' : 'Manage'}
                                            </Button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </Card>

            {/* Order Detail Modal */}
            <Modal
                isOpen={Boolean(selectedOrder)}
                onClose={() => setSelectedOrder(null)}
                title={selectedOrder ? `${isAr ? 'تفاصيل الطلب' : 'Order'} #${selectedOrder.id.slice(-6).toUpperCase()}` : ''}
                maxWidth="max-w-lg"
            >
                {selectedOrder && (
                    <div className="space-y-5">
                        <div className="bg-slate-50 dark:bg-slate-800/60 p-4 rounded-xl border border-slate-200/70 dark:border-slate-700 space-y-2 text-sm">
                            <div className="flex justify-between">
                                <span className="text-slate-500">{isAr ? 'المريض:' : 'Patient:'}</span>
                                <span className="font-bold text-slate-900 dark:text-white">{selectedOrder.patientName}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-slate-500">{isAr ? 'العنوان:' : 'Address:'}</span>
                                <span className="font-semibold text-slate-700 dark:text-slate-200">{selectedOrder.address || '--'}</span>
                            </div>
                            <div className="flex justify-between">
                                <span className="text-slate-500">{isAr ? 'الهاتف:' : 'Phone:'}</span>
                                <span className="font-semibold text-slate-700 dark:text-slate-200 tabular-nums" dir="ltr">
                                    {selectedOrder.phone || '--'}
                                </span>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <p className="text-xs font-bold text-slate-500">{isAr ? 'الأدوية وحالة المخزون' : 'Requested Medications & Stock'}</p>
                            {selectedOrder.medications?.map((med, i) => {
                                const invItem = inventory.find((inv) => inv.name.toLowerCase() === med.name.toLowerCase());
                                const isInStock = invItem && invItem.stock > 0;
                                return (
                                    <div
                                        key={i}
                                        className="p-3.5 rounded-xl bg-white dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3"
                                    >
                                        <div>
                                            <p className="text-sm font-bold text-slate-900 dark:text-white">{med.name}</p>
                                            <p className="text-xs text-slate-500">{[med.dose, med.freq].filter(Boolean).join(' • ')}</p>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            {isInStock ? (
                                                <Badge variant="success">
                                                    {isAr ? `متوفر (${invItem.stock})` : `In stock (${invItem.stock})`}
                                                </Badge>
                                            ) : (
                                                <>
                                                    <Badge variant="destructive">{isAr ? 'غير متوفر' : 'Out'}</Badge>
                                                    <Button size="sm" variant="secondary" onClick={() => handleQuickAddStock(med.name)}>
                                                        +10
                                                    </Button>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        <div className="flex gap-2.5 pt-2">
                            {selectedOrder.status === 'pending' && (
                                <>
                                    <Button
                                        className="flex-1"
                                        disabled={actionLoading}
                                        onClick={() => updateOrderStatus(selectedOrder.id, 'processing', selectedOrder)}
                                    >
                                        {isAr ? 'تجهيز وخصم المخزون' : 'Process & Deduct Stock'}
                                    </Button>
                                    <Button
                                        variant="destructive"
                                        disabled={actionLoading}
                                        onClick={() => updateOrderStatus(selectedOrder.id, 'cancelled', selectedOrder)}
                                    >
                                        {isAr ? 'إلغاء' : 'Cancel'}
                                    </Button>
                                </>
                            )}
                            {selectedOrder.status === 'processing' && (
                                <Button
                                    variant="accent"
                                    className="w-full"
                                    disabled={actionLoading}
                                    onClick={() => updateOrderStatus(selectedOrder.id, 'delivered', selectedOrder)}
                                >
                                    {isAr ? 'تأكيد التوصيل' : 'Mark as Delivered'}
                                </Button>
                            )}
                        </div>
                    </div>
                )}
            </Modal>
        </div>
    );
}
