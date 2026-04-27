import { useEffect, useState, useMemo } from 'react';
import { 
  Plus, 
  Minus, 
  LayoutDashboard, 
  PieChart as PieChartIcon, 
  ArrowUpCircle, 
  ArrowDownCircle, 
  LogOut, 
  Calendar, 
  ChevronLeft, 
  ChevronRight,
  TrendingDown,
  Sparkles,
  Search,
  Filter,
  IndianRupee
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  PieChart, 
  Pie, 
  Cell, 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  Legend 
} from 'recharts';
import Markdown from 'react-markdown';
import { 
  auth, 
  db, 
  signInWithGoogle, 
  logout, 
  Transaction, 
  handleFirestoreError 
} from './lib/firebase';
import { 
  onAuthStateChanged, 
  User 
} from 'firebase/auth';
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  addDoc, 
  deleteDoc, 
  doc, 
  serverTimestamp,
  orderBy
} from 'firebase/firestore';
import { getSavingsInsights } from './services/geminiService';

const CATEGORIES = [
  'Food & Dining',
  'Transport',
  'Shopping',
  'Entertainment',
  'Utilities',
  'Health',
  'Self-Care',
  'Travel',
  'Salary',
  'Investment',
  'Gift',
  'Other'
];

const COLORS = ['#6366f1', '#ec4899', '#f59e0b', '#10b981', '#ef4444', '#8b5cf6', '#06b6d4', '#f97316'];

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [currentDate, setCurrentDate] = useState(new Date());
  
  // UI State
  const [view, setView] = useState<'dashboard' | 'add' | 'list' | 'budget'>('dashboard');
  const [aiInsights, setAiInsights] = useState<string | null>(null);
  const [isInsightsLoading, setIsInsightsLoading] = useState(false);
  const [monthlyBudget, setMonthlyBudget] = useState<number>(0);
  const [tempBudget, setTempBudget] = useState('0');

  const currentMonth = currentDate.getMonth();
  const currentYear = currentDate.getFullYear();

  useEffect(() => {
    if (user) {
      const savedBudget = localStorage.getItem(`budget_${user.uid}_${currentMonth}_${currentYear}`);
      if (savedBudget) setMonthlyBudget(parseFloat(savedBudget));
      else setMonthlyBudget(0);
    }
  }, [user, currentMonth, currentYear]);

  const saveBudget = (val: number) => {
    if (user) {
      setMonthlyBudget(val);
      localStorage.setItem(`budget_${user.uid}_${currentMonth}_${currentYear}`, val.toString());
      setView('dashboard');
    }
  };

  // Form State
  const [amount, setAmount] = useState('');
  const [type, setType] = useState<'income' | 'expense'>('expense');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [purpose, setPurpose] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!user) {
      setTransactions([]);
      return;
    }

    const q = query(
      collection(db, 'transactions'),
      where('userId', '==', user.uid),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Transaction[];
      setTransactions(data);
    }, (err) => handleFirestoreError(err, 'list', 'transactions'));

    return unsubscribe;
  }, [user]);

  const filteredTransactions = useMemo(() => {
    return transactions.filter(t => t.month === currentMonth && t.year === currentYear);
  }, [transactions, currentMonth, currentYear]);

  const summary = useMemo(() => {
    return filteredTransactions.reduce((acc, t) => {
      if (t.type === 'expense') {
        acc.expense += t.amount;
        acc.byCategory[t.category] = (acc.byCategory[t.category] || 0) + t.amount;
      } else {
        acc.income += t.amount;
      }
      return acc;
    }, { income: 0, expense: 0, byCategory: {} as Record<string, number> });
  }, [filteredTransactions]);

  const chartData = useMemo(() => {
    return Object.entries(summary.byCategory).map(([name, value]) => ({ name, value }));
  }, [summary]);

  const handleAddTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    const dateObj = new Date(selectedDate);
    
    try {
      await addDoc(collection(db, 'transactions'), {
        amount: parseFloat(amount),
        type,
        category,
        purpose,
        date: selectedDate,
        month: dateObj.getMonth(),
        year: dateObj.getFullYear(),
        userId: user.uid,
        createdAt: serverTimestamp()
      });
      
      // Reset form
      setAmount('');
      setPurpose('');
      setView('dashboard');
    } catch (err) {
      handleFirestoreError(err, 'create', 'transactions');
    }
  };

  const handleDeleteTransaction = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'transactions', id));
    } catch (err) {
      handleFirestoreError(err, 'delete', 'transactions');
    }
  };

  const getInsights = async () => {
    setIsInsightsLoading(true);
    const insights = await getSavingsInsights(filteredTransactions, currentMonth, currentYear);
    setAiInsights(insights);
    setIsInsightsLoading(false);
  };

  const changeMonth = (offset: number) => {
    const nextDate = new Date(currentYear, currentMonth + offset, 1);
    setCurrentDate(nextDate);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full bg-white rounded-3xl shadow-2xl p-8 text-center"
        >
          <div className="h-20 w-20 bg-indigo-100 rounded-2xl flex items-center justify-center mx-auto mb-6 transform rotate-12">
            <IndianRupee className="h-10 w-10 text-indigo-600 -rotate-12" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Expense Tracker</h1>
          <p className="text-gray-500 mb-8">Smart expense tracking & AI-powered savings insights.</p>
          <button
            onClick={signInWithGoogle}
            className="w-full flex items-center justify-center gap-3 bg-gray-900 text-white py-4 rounded-2xl font-semibold hover:bg-gray-800 transition-all active:scale-95 shadow-lg"
          >
            <img src="https://www.google.com/favicon.ico" alt="Google" className="w-5 h-5" />
            Sign in with Google
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 font-sans pb-24">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 bg-indigo-600 rounded-lg flex items-center justify-center">
              <IndianRupee className="h-5 w-5 text-white" />
            </div>
            <span className="font-bold text-xl tracking-tight">Expense Tracker</span>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden sm:flex flex-col items-end">
              <span className="text-sm font-medium">{user.displayName}</span>
              <span className="text-xs text-gray-400 leading-none">{user.email}</span>
            </div>
            <button 
              onClick={logout}
              className="p-2 hover:bg-red-50 rounded-full text-gray-400 hover:text-red-600 transition-colors"
            >
              <LogOut className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8">
        {/* Month Selector */}
        <div className="flex items-center justify-between mb-8 bg-white p-2 rounded-2xl shadow-sm border border-gray-100">
          <button 
            onClick={() => changeMonth(-1)}
            className="p-3 hover:bg-gray-100 rounded-xl transition-colors"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-3 font-semibold text-lg">
            <Calendar className="h-5 w-5 text-indigo-600" />
            {currentDate.toLocaleString('default', { month: 'long', year: 'numeric' })}
          </div>
          <button 
            onClick={() => changeMonth(1)}
            className="p-3 hover:bg-gray-100 rounded-xl transition-colors"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        <AnimatePresence mode="wait">
          {view === 'dashboard' && (
            <motion.div
              key="dashboard"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="space-y-8"
            >
              {/* Summary Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <div className="bg-indigo-600 text-white p-6 rounded-3xl shadow-xl shadow-indigo-100">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-2 bg-indigo-500/50 rounded-xl">
                      <TrendingDown className="h-6 w-6" />
                    </div>
                    <span className="text-xs font-medium bg-indigo-500 px-2 py-1 rounded-full">Balance</span>
                  </div>
                  <h3 className="text-gray-100 text-sm font-medium">Monthly Balance</h3>
                  <p className="text-3xl font-bold mt-1 tracking-tight">
                    ₹{(summary.income - summary.expense).toLocaleString()}
                  </p>
                </div>

                <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-2 bg-green-50 rounded-xl">
                      <ArrowUpCircle className="h-6 w-6 text-green-600" />
                    </div>
                    <span className="text-xs font-medium text-green-600 bg-green-50 px-2 py-1 rounded-full">Income</span>
                  </div>
                  <h3 className="text-gray-500 text-sm font-medium">Total Income</h3>
                  <p className="text-3xl font-bold mt-1 tracking-tight">
                    ₹{summary.income.toLocaleString()}
                  </p>
                </div>

                <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-2 bg-red-50 rounded-xl">
                      <ArrowDownCircle className="h-6 w-6 text-red-600" />
                    </div>
                    <span className="text-xs font-medium text-red-600 bg-red-50 px-2 py-1 rounded-full">Expense</span>
                  </div>
                  <h3 className="text-gray-500 text-sm font-medium">Total Spending</h3>
                  <p className="text-3xl font-bold mt-1 tracking-tight text-red-600">
                    ₹{summary.expense.toLocaleString()}
                  </p>
                </div>
              </div>

              {/* Budget Progress */}
              <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-bold text-gray-900">Monthly Budget</h3>
                  <button 
                    onClick={() => {
                      setTempBudget(monthlyBudget.toString());
                      setView('budget');
                    }}
                    className="text-xs font-semibold text-indigo-600 hover:bg-indigo-50 px-3 py-1 rounded-full border border-indigo-100"
                  >
                    Set Budget
                  </button>
                </div>
                {monthlyBudget > 0 ? (
                  <div className="space-y-3">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500">
                        {Math.min(100, Math.round((summary.expense / monthlyBudget) * 100))}% of ₹{monthlyBudget.toLocaleString()} spent
                      </span>
                      <span className={`font-semibold ${summary.expense > monthlyBudget ? 'text-red-500' : 'text-green-600'}`}>
                        ₹{Math.max(0, monthlyBudget - summary.expense).toLocaleString()} remaining
                      </span>
                    </div>
                    <div className="h-3 w-full bg-gray-100 rounded-full overflow-hidden">
                      <motion.div 
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min(100, (summary.expense / monthlyBudget) * 100)}%` }}
                        className={`h-full ${summary.expense > monthlyBudget ? 'bg-red-500' : 'bg-indigo-600'}`}
                      />
                    </div>
                  </div>
                ) : (
                  <p className="text-center text-gray-400 py-2 text-sm italic">
                    Set a monthly budget to track your spending limits.
                  </p>
                )}
              </div>

              {/* Charts */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div className="bg-white p-8 rounded-3xl border border-gray-100 shadow-sm">
                  <h3 className="font-bold text-lg mb-6 flex items-center gap-2">
                    <PieChartIcon className="h-5 w-5 text-indigo-600" />
                    Spending by Category
                  </h3>
                  <div className="h-64">
                    {chartData.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={chartData}
                            cx="50%"
                            cy="50%"
                            innerRadius={60}
                            outerRadius={80}
                            paddingAngle={5}
                            dataKey="value"
                            label
                          >
                            {chartData.map((_, index) => (
                              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip />
                        </PieChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="h-full flex items-center justify-center text-gray-400 border-2 border-dashed border-gray-100 rounded-2xl">
                        No spending data for this month
                      </div>
                    )}
                  </div>
                </div>

                {/* AI Insights Card */}
                <div className="bg-gradient-to-br from-indigo-50 to-white p-8 rounded-3xl border border-indigo-100 shadow-sm relative overflow-hidden">
                  <div className="absolute top-0 right-0 p-4 opacity-10">
                    <Sparkles className="h-24 w-24 text-indigo-600" />
                  </div>
                  <h3 className="font-bold text-lg mb-4 flex items-center gap-2 relative">
                    <Sparkles className="h-5 w-5 text-indigo-600" />
                    AI Savings Insights
                  </h3>
                  
                  {aiInsights ? (
                    <motion.div 
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="prose prose-sm max-h-64 overflow-y-auto scrollbar-hide text-gray-700"
                    >
                      <Markdown>{aiInsights}</Markdown>
                      <button 
                        onClick={() => setAiInsights(null)}
                        className="mt-4 text-xs font-semibold text-indigo-600 hover:underline"
                      >
                        Refresh Insights
                      </button>
                    </motion.div>
                  ) : (
                    <div className="flex flex-col items-center justify-center h-56 text-center">
                      <p className="text-gray-500 mb-6 max-w-xs">
                        Get personalized advice to grow your savings based on your spending patterns.
                      </p>
                      <button 
                        onClick={getInsights}
                        disabled={isInsightsLoading}
                        className="bg-indigo-600 text-white px-6 py-3 rounded-2xl font-semibold flex items-center gap-3 hover:bg-indigo-700 transition-all shadow-md active:scale-95 disabled:opacity-50"
                      >
                        {isInsightsLoading ? (
                          <div className="h-4 w-4 border-2 border-white/50 border-t-white animate-spin rounded-full"></div>
                        ) : (
                          <Sparkles className="h-4 w-4" />
                        )}
                        Analyze Spending
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Recent Transactions List */}
              <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="p-6 border-b border-gray-50 flex items-center justify-between">
                  <h3 className="font-bold text-lg tracking-tight">Recent Activity</h3>
                  <button 
                    onClick={() => setView('list')}
                    className="text-sm font-semibold text-indigo-600 hover:text-indigo-700"
                  >
                    View All
                  </button>
                </div>
                <div className="divide-y divide-gray-50">
                  {filteredTransactions.length > 0 ? (
                    filteredTransactions.slice(0, 5).map(t => (
                      <div key={t.id} className="p-4 flex items-center justify-between hover:bg-gray-50 transition-colors group">
                        <div className="flex items-center gap-4">
                          <div className={`p-3 rounded-2xl ${t.type === 'expense' ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-600'}`}>
                            {t.type === 'expense' ? <Minus className="h-5 w-5" /> : <Plus className="h-5 w-5" />}
                          </div>
                          <div>
                            <p className="font-semibold text-sm">{t.category}</p>
                            <p className="text-xs text-gray-400">{t.purpose || 'No description'}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className={`font-bold ${t.type === 'expense' ? 'text-gray-900' : 'text-green-600'}`}>
                            {t.type === 'expense' ? '-' : '+'}₹{t.amount.toLocaleString()}
                          </p>
                          <p className="text-[10px] text-gray-400 uppercase font-medium">{t.date}</p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="p-12 text-center text-gray-400">
                      No transactions recorded this month.
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}

          {view === 'add' && (
            <motion.div
              key="add"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="max-w-xl mx-auto"
            >
              <div className="bg-white p-8 rounded-3xl shadow-xl border border-gray-100">
                <h2 className="text-2xl font-bold mb-6">New Transaction</h2>
                <form onSubmit={handleAddTransaction} className="space-y-6">
                  <div className="flex p-1 bg-gray-100 rounded-2xl">
                    <button
                      type="button"
                      onClick={() => setType('expense')}
                      className={`flex-1 py-3 rounded-xl font-semibold transition-all ${type === 'expense' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'}`}
                    >
                      Expense
                    </button>
                    <button
                      type="button"
                      onClick={() => setType('income')}
                      className={`flex-1 py-3 rounded-xl font-semibold transition-all ${type === 'income' ? 'bg-white text-green-600 shadow-sm' : 'text-gray-500'}`}
                    >
                      Income
                    </button>
                  </div>

                  <div className="space-y-1">
                    <label className="text-sm font-semibold text-gray-700 ml-1">Amount</label>
                    <div className="relative">
                      <IndianRupee className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                      <input
                        type="number"
                        step="0.01"
                        required
                        placeholder="0.00"
                        value={amount}
                        onFocus={(e) => e.target.select()}
                        onChange={(e) => setAmount(e.target.value)}
                        className="w-full pl-12 pr-4 py-4 bg-gray-50 rounded-2xl border border-transparent focus:border-indigo-500 focus:bg-white outline-none transition-all text-xl font-bold"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-sm font-semibold text-gray-700 ml-1">Category</label>
                      <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        className="w-full px-4 py-4 bg-gray-50 rounded-2xl border border-transparent focus:border-indigo-500 focus:bg-white outline-none transition-all appearance-none cursor-pointer"
                      >
                        {CATEGORIES.map(c => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-sm font-semibold text-gray-700 ml-1">Date</label>
                      <input
                        type="date"
                        required
                        value={selectedDate}
                        onChange={(e) => setSelectedDate(e.target.value)}
                        className="w-full px-4 py-4 bg-gray-50 rounded-2xl border border-transparent focus:border-indigo-500 focus:bg-white outline-none transition-all cursor-pointer"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-sm font-semibold text-gray-700 ml-1">Purpose (Optional)</label>
                    <textarea
                      placeholder="What was this for?"
                      value={purpose}
                      onChange={(e) => setPurpose(e.target.value)}
                      className="w-full px-4 py-4 bg-gray-50 rounded-2xl border border-transparent focus:border-indigo-500 focus:bg-white outline-none transition-all resize-none h-24"
                    />
                  </div>

                  <div className="flex gap-4 pt-4">
                    <button
                      type="button"
                      onClick={() => setView('dashboard')}
                      className="flex-1 py-4 font-semibold text-gray-500 hover:text-gray-700"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="flex-[2] bg-indigo-600 text-white py-4 rounded-2xl font-bold hover:bg-indigo-700 transition-all shadow-lg active:scale-95"
                    >
                      Add Entry
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          )}

          {view === 'budget' && (
            <motion.div
              key="budget"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="max-w-md mx-auto"
            >
              <div className="bg-white p-8 rounded-3xl shadow-xl border border-gray-100 text-center">
                <div className="h-16 w-16 bg-indigo-50 rounded-2xl flex items-center justify-center mx-auto mb-6">
                  <TrendingDown className="h-8 w-8 text-indigo-600" />
                </div>
                <h2 className="text-2xl font-bold mb-2">Set Monthly Budget</h2>
                <p className="text-gray-500 mb-8 text-sm">How much do you want to limit your spending to this month?</p>
                
                <div className="relative mb-8">
                  <IndianRupee className="absolute left-4 top-1/2 -translate-y-1/2 h-6 w-6 text-gray-400" />
                  <input
                    type="number"
                    value={tempBudget}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setTempBudget(e.target.value)}
                    className="w-full pl-12 pr-4 py-6 bg-gray-50 rounded-2xl border-2 border-transparent focus:border-indigo-500 outline-none text-3xl font-bold transition-all text-center"
                  />
                </div>

                <div className="flex gap-4">
                  <button
                    onClick={() => setView('dashboard')}
                    className="flex-1 py-4 font-semibold text-gray-500"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => saveBudget(parseFloat(tempBudget) || 0)}
                    className="flex-[2] bg-indigo-600 text-white py-4 rounded-2xl font-bold hover:bg-indigo-700 transition-all shadow-lg active:scale-95"
                  >
                    Set Budget
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {view === 'list' && (
            <motion.div
              key="list"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-2xl font-bold">Transaction History</h2>
                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <input 
                      type="text" 
                      placeholder="Search transactions..." 
                      className="pl-10 pr-4 py-2 bg-white border border-gray-200 rounded-xl text-sm focus:border-indigo-500 outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="divide-y divide-gray-50">
                  {filteredTransactions.map(t => (
                    <div key={t.id} className="p-6 flex items-center justify-between hover:bg-gray-50 transition-colors group">
                      <div className="flex items-center gap-5">
                        <div className={`p-4 rounded-2xl ${t.type === 'expense' ? 'bg-red-50 text-red-600' : 'bg-green-50 text-green-600'}`}>
                          {t.type === 'expense' ? <Minus className="h-6 w-6" /> : <Plus className="h-6 w-6" />}
                        </div>
                        <div>
                          <p className="font-bold text-base">{t.category}</p>
                          <p className="text-sm text-gray-500">{t.purpose || 'No description'}</p>
                          <p className="text-xs text-gray-400 mt-1 uppercase font-semibold">{t.date}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-6">
                        <div className="text-right">
                          <p className={`text-lg font-bold ${t.type === 'expense' ? 'text-gray-900' : 'text-green-600'}`}>
                            {t.type === 'expense' ? '-' : '+'}₹{t.amount.toLocaleString()}
                          </p>
                        </div>
                        <button 
                          onClick={() => t.id && handleDeleteTransaction(t.id)}
                          className="p-2 text-gray-300 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100"
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                  {filteredTransactions.length === 0 && (
                    <div className="p-20 text-center flex flex-col items-center">
                      <div className="h-16 w-16 bg-gray-50 rounded-full flex items-center justify-center mb-4">
                        <Filter className="h-8 w-8 text-gray-200" />
                      </div>
                      <p className="text-gray-400 font-medium">No transactions match your filters.</p>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Persistent Bottom Nav */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white/80 backdrop-blur-lg border-t border-gray-200 px-6 py-4 z-40">
        <div className="max-w-xl mx-auto flex items-center justify-between">
          <button 
            onClick={() => setView('dashboard')}
            className={`flex flex-col items-center gap-1 transition-all ${view === 'dashboard' ? 'text-indigo-600 scale-110' : 'text-gray-400 hover:text-gray-600'}`}
          >
            <LayoutDashboard className="h-6 w-6" />
            <span className="text-[10px] font-bold uppercase tracking-wider">Dashboard</span>
          </button>
          
          <button 
            onClick={() => {
              setAmount('');
              setPurpose('');
              setType('expense');
              setCategory(CATEGORIES[0]);
              setSelectedDate(new Date().toISOString().split('T')[0]);
              setView('add');
            }}
            className="flex items-center justify-center p-4 bg-indigo-600 rounded-full text-white shadow-lg shadow-indigo-200 -mt-12 hover:bg-indigo-700 transition-all active:scale-90 hover:rotate-90"
          >
            <Plus className="h-7 w-7" />
          </button>

          <button 
            onClick={() => setView('list')}
            className={`flex flex-col items-center gap-1 transition-all ${view === 'list' ? 'text-indigo-600 scale-110' : 'text-gray-400 hover:text-gray-600'}`}
          >
            <PieChartIcon className="h-6 w-6" />
            <span className="text-[10px] font-bold uppercase tracking-wider">Activity</span>
          </button>
        </div>
      </nav>
    </div>
  );
}

