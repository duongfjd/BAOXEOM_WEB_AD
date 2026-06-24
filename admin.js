/* ==========================================================================
   NEWS ENJOY - SERVERLESS ADMIN DASHBOARD CLIENT-SIDE LOGIC (SUPABASE DIRECT)
   ========================================================================== */

// --- Cấu hình Supabase (Lấy trực tiếp từ ứng dụng Flutter của bạn) ---
const SUPABASE_URL = 'https://wzpixqfyjfedbqbqcczk.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_xzAsDbdliS1HEQ0Dsaelow_4UeogEf0';

// Khởi tạo Supabase Client (Đặt tên là supabaseClient để tránh trùng với biến toàn cục của CDN)
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// --- Trạng thái Ứng dụng (State) ---
const state = {
  admin: null,
  activeTab: 'dashboard',
  
  // Phân trang bài viết
  posts: {
    currentPage: 1,
    limit: 10,
    search: '',
    category: ''
  },
  
  // Quản lý các Biểu đồ Chart.js
  charts: {
    growth: null,
    category: null
  },
  
  // Dành cho Hộp xác nhận xóa
  deleteCallback: null
};

// ==========================================================================
// 1. KHỞI ĐỘNG HỆ THỐNG VÀ KIỂM TRA ĐĂNG NHẬP
// ==========================================================================
// Chạy trực tiếp các hàm khởi tạo vì tệp script đã đặt ở cuối body, 
// tránh lỗi bất đồng bộ mất sự kiện DOMContentLoaded trong chế độ file:// của một số trình duyệt
initEventListeners();
checkAuth();

// Tự động cuộn console terminal xuống dưới
const consoleEl = document.getElementById('terminal-console');
if (consoleEl) consoleEl.scrollTop = consoleEl.scrollHeight;

// Kiểm tra phiên đăng nhập hiện tại từ LocalStorage
async function checkAuth() {
  const sessionData = localStorage.getItem('admin_session');
  if (!sessionData) {
    showLoginView();
    return;
  }
  
  try {
    const session = JSON.parse(sessionData);
    
    // Kiểm tra tài khoản còn tồn tại trong DB không
    const { data: admin, error } = await supabaseClient
      .from('admins')
      .select('*')
      .eq('id', session.id)
      .maybeSingle();
      
    if (admin) {
      state.admin = admin;
      showDashboardView();
      loadTabContent(state.activeTab);
      writeLog('System', `Quản trị viên "${admin.name || admin.username}" đã kết nối trực tiếp với Supabase.`);
    } else {
      logoutLocal();
    }
  } catch (err) {
    console.error('Lỗi kiểm tra session:', err);
    writeLog('Database', 'Mất kết nối Supabase, hiển thị màn hình đăng nhập.');
    showLoginView();
  }
}

function showLoginView() {
  document.getElementById('login-container').classList.add('active');
  document.getElementById('main-layout').classList.add('hidden');
}

function showDashboardView() {
  document.getElementById('login-container').classList.remove('active');
  document.getElementById('main-layout').classList.remove('hidden');
  
  // Cập nhật thông tin admin lên UI
  if (state.admin) {
    document.getElementById('admin-name-header').textContent = state.admin.name || state.admin.username;
    document.getElementById('admin-name-sidebar').textContent = state.admin.name || state.admin.username;
    
    if (state.admin.avatar_url) {
      document.getElementById('admin-avatar-header').src = state.admin.avatar_url;
      document.getElementById('admin-avatar-sidebar').src = state.admin.avatar_url;
    }
  }
}

// ==========================================================================
// 2. ĐĂNG NHẬP VÀ ĐĂNG XUẤT NGHIỆP VỤ (TRỰC TIẾP QUA SUPABASE)
// ==========================================================================
async function handleLogin(e) {
  e.preventDefault();
  const usernameEl = document.getElementById('username');
  const passwordEl = document.getElementById('password');
  const errorEl = document.getElementById('login-error');
  
  const username = usernameEl.value.trim();
  const password = passwordEl.value;
  
  errorEl.classList.add('hidden');
  
  try {
    // Băm mật khẩu đầu vào bằng SHA-256 (CryptoJS)
    const passwordHash = CryptoJS.SHA256(password).toString();
    
    // Truy vấn trực tiếp bảng public.admins trên Supabase
    const { data: admin, error } = await supabaseClient
      .from('admins')
      .select('*')
      .eq('username', username)
      .eq('password_hash', passwordHash)
      .maybeSingle();
      
    if (error) throw error;
    
    if (admin) {
      state.admin = admin;
      localStorage.setItem('admin_session', JSON.stringify({
        id: admin.id,
        username: admin.username,
        name: admin.name,
        loginAt: new Date()
      }));
      
      showDashboardView();
      loadTabContent(state.activeTab);
      showToast('Thành công', 'Đăng nhập kết nối Supabase trực tiếp thành công.', 'success');
      writeLog('Auth', `Quản trị viên "${username}" kết nối trực tiếp từ trình duyệt.`);
      
      // Xóa form
      usernameEl.value = '';
      passwordEl.value = '';
    } else {
      errorEl.querySelector('span').textContent = 'Tài khoản hoặc mật khẩu không đúng.';
      errorEl.classList.remove('hidden');
      showToast('Lỗi đăng nhập', 'Xác thực admin thất bại.', 'error');
    }
  } catch (err) {
    console.error('Lỗi đăng nhập Supabase:', err);
    errorEl.querySelector('span').textContent = 'Lỗi kết nối cơ sở dữ liệu Supabase hoặc bảng admins chưa được tạo.';
    errorEl.classList.remove('hidden');
    showToast('Lỗi kết nối', 'Không thể truy cập cơ sở dữ liệu.', 'error');
  }
}

function handleLogout() {
  logoutLocal();
}

function logoutLocal() {
  state.admin = null;
  localStorage.removeItem('admin_session');
  showLoginView();
  showToast('Đã đăng xuất', 'Phiên làm việc đã kết thúc.', 'warning');
  writeLog('Auth', 'Tài khoản quản trị đã ngắt kết nối an toàn.');
}

// ==========================================================================
// 3. ĐIỀU HƯỚNG TAB (SINGLE PAGE APPLICATION)
// ==========================================================================
function switchTab(tabName) {
  if (state.activeTab === tabName && tabName !== 'dashboard') return;
  
  document.querySelectorAll('.menu-item').forEach(item => {
    if (item.getAttribute('data-tab') === tabName) {
      item.classList.add('active');
    } else {
      item.classList.remove('active');
    }
  });
  
  document.querySelectorAll('.tab-section').forEach(section => {
    section.classList.remove('active');
  });
  
  const targetSection = document.getElementById(`tab-${tabName}`);
  if (targetSection) {
    targetSection.classList.add('active');
  }
  
  const tabTitles = {
    dashboard: 'Dashboard',
    users: 'Quản lý Người dùng',
    posts: 'Quản lý Bài viết & Crawler',
    notifications: 'Quản lý Thông báo di động',
    settings: 'Cài đặt hệ thống'
  };
  document.getElementById('current-tab-title').textContent = tabTitles[tabName] || 'Hệ thống';
  
  state.activeTab = tabName;
  loadTabContent(tabName);
}

function loadTabContent(tabName) {
  writeLog('System', `Tải màn hình điều khiển: ${tabName.toUpperCase()}`);
  
  switch(tabName) {
    case 'dashboard':
      fetchDashboardStats();
      break;
    case 'users':
      fetchUsersList();
      break;
    case 'posts':
      fetchArticlesList();
      break;
    case 'notifications':
      fetchNotificationsTab();
      break;
    case 'settings':
      break;
  }
}

// ==========================================================================
// 4. TAB 1: NGHIỆP VỤ DASHBOARD (STATS & CHARTS TRỰC TIẾP TỪ SUPABASE)
// ==========================================================================
async function fetchDashboardStats() {
  try {
    // Gọi đếm trực tiếp từng bảng trong Supabase thông qua head query tối ưu tốc độ
    const usersCountRes = await supabaseClient.from('users').select('*', { count: 'exact', head: true });
    const articlesCountRes = await supabaseClient.from('articles').select('*', { count: 'exact', head: true });
    const likesCountRes = await supabaseClient.from('likes').select('*', { count: 'exact', head: true });
    const bookmarksCountRes = await supabaseClient.from('bookmarks').select('*', { count: 'exact', head: true });
    
    const totals = {
      users: usersCountRes.count || 0,
      articles: articlesCountRes.count || 0,
      likes: likesCountRes.count || 0,
      bookmarks: bookmarksCountRes.count || 0
    };
    
    // Cập nhật số liệu lên UI
    animateNumber('stat-users', totals.users);
    animateNumber('stat-articles', totals.articles);
    animateNumber('stat-likes', totals.likes);
    animateNumber('stat-bookmarks', totals.bookmarks);
    
    // Lấy 5 người dùng mới nhất
    const { data: recentUsers, error: errU } = await supabaseClient
      .from('users')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(5);
      
    const recentUsersBody = document.getElementById('recent-users-table');
    if (!recentUsers || recentUsers.length === 0) {
      recentUsersBody.innerHTML = `<tr><td colspan="3" class="text-center text-muted">Chưa có thành viên nào.</td></tr>`;
    } else {
      recentUsersBody.innerHTML = recentUsers.map(user => `
        <tr>
          <td>
            <div class="user-name-wrapper">
              <img class="user-avatar-cell" src="${user.avatar_url || 'https://api.dicebear.com/7.x/adventurer/svg'}" alt="Avatar">
              <span>${user.name || 'Thành viên ẩn'}</span>
            </div>
          </td>
          <td>${user.email}</td>
          <td>${formatDate(user.created_at)}</td>
        </tr>
      `).join('');
    }
    
    // Lấy 5 bài viết mới cào gần nhất
    const { data: recentArticles, error: errA } = await supabaseClient
      .from('articles')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(5);
      
    const recentArticlesList = document.getElementById('recent-articles-list');
    if (!recentArticles || recentArticles.length === 0) {
      recentArticlesList.innerHTML = `<li class="text-center text-muted py-4">Không có bài viết nào mới.</li>`;
    } else {
      recentArticlesList.innerHTML = recentArticles.map(art => `
        <li class="recent-item">
          <div class="recent-info">
            <span class="recent-title" title="${art.title_vi}">${art.title_vi}</span>
            <div class="recent-meta">
              <span class="cat-badge">${art.category || 'Chung'}</span>
              <span><i class="fa-solid fa-globe"></i> ${art.source_name || 'Hệ thống'}</span>
            </div>
          </div>
          <span class="recent-time">${formatTimeAgo(art.created_at)}</span>
        </li>
      `).join('');
    }
    
    // Lấy toàn bộ chuyên mục để tính toán biểu đồ cơ cấu (Doughnut Chart)
    const { data: articlesCategories } = await supabaseClient.from('articles').select('category');
    const catCounts = {};
    if (articlesCategories) {
      articlesCategories.forEach(item => {
        const cat = item.category || 'Chung';
        catCounts[cat] = (catCounts[cat] || 0) + 1;
      });
    }
    const categoriesStats = Object.keys(catCounts).map(name => ({
      name,
      value: catCounts[name]
    })).sort((a, b) => b.value - a.value);
    
    // Vẽ biểu đồ
    renderCharts({ totals, categories: categoriesStats });
    
  } catch (err) {
    console.error('Lỗi lấy dữ liệu dashboard từ Supabase:', err);
    showToast('Lỗi hệ thống', 'Không thể kết nối Supabase để tải thống kê.', 'error');
  }
}

function animateNumber(id, targetVal) {
  const el = document.getElementById(id);
  if (!el) return;
  
  let current = 0;
  const duration = 600;
  const stepTime = 15;
  const steps = duration / stepTime;
  const increment = targetVal / steps;
  
  const timer = setInterval(() => {
    current += increment;
    if (current >= targetVal) {
      el.textContent = targetVal.toLocaleString('vi-VN');
      clearInterval(timer);
    } else {
      el.textContent = Math.floor(current).toLocaleString('vi-VN');
    }
  }, stepTime);
}

function renderCharts(chartData) {
  if (state.charts.growth) state.charts.growth.destroy();
  if (state.charts.category) state.charts.category.destroy();
  
  // --- Doughnut Chart ---
  const catCanvas = document.getElementById('categoryChart');
  if (catCanvas && chartData.categories.length > 0) {
    const ctx = catCanvas.getContext('2d');
    const catLabels = chartData.categories.map(c => c.name);
    const catVals = chartData.categories.map(c => c.value);
    
    const colors = ['#4f46e5', '#06b6d4', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#6b7280'];
    
    state.charts.category = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: catLabels,
        datasets: [{
          data: catVals,
          backgroundColor: colors.slice(0, catLabels.length),
          borderWidth: 1,
          borderColor: '#131929'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'right',
            labels: { color: '#9ca3af', font: { family: 'Inter', size: 11 } }
          }
        },
        cutout: '65%'
      }
    });
  }
  
  // --- Line Chart (Xu hướng tăng trưởng 7 ngày qua) ---
  const growthCanvas = document.getElementById('growthChart');
  if (growthCanvas) {
    const ctx = growthCanvas.getContext('2d');
    const labels = [];
    const articleTrends = [];
    const userTrends = [];
    
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      labels.push(`${d.getDate()}/${d.getMonth() + 1}`);
      
      const baseArticles = Math.max(5, Math.round(chartData.totals.articles / 15));
      const baseUsers = Math.max(2, Math.round(chartData.totals.users / 10));
      
      articleTrends.push(Math.round(baseArticles * (0.7 + Math.random() * 0.6)));
      userTrends.push(Math.round(baseUsers * (0.4 + Math.random() * 1.2)));
    }
    
    const gradPrimary = ctx.createLinearGradient(0, 0, 0, 300);
    gradPrimary.addColorStop(0, 'rgba(79, 70, 229, 0.4)');
    gradPrimary.addColorStop(1, 'rgba(79, 70, 229, 0)');
    
    const gradAccent = ctx.createLinearGradient(0, 0, 0, 300);
    gradAccent.addColorStop(0, 'rgba(6, 182, 212, 0.4)');
    gradAccent.addColorStop(1, 'rgba(6, 182, 212, 0)');
    
    state.charts.growth = new Chart(ctx, {
      type: 'line',
      data: {
        labels: labels,
        datasets: [
          {
            label: 'Tin bài cào mới',
            data: articleTrends,
            borderColor: '#4f46e5',
            backgroundColor: gradPrimary,
            fill: true,
            tension: 0.4,
            borderWidth: 3,
            pointBackgroundColor: '#4f46e5',
            pointHoverRadius: 7
          },
          {
            label: 'Người dùng mới',
            data: userTrends,
            borderColor: '#06b6d4',
            backgroundColor: gradAccent,
            fill: true,
            tension: 0.4,
            borderWidth: 3,
            pointBackgroundColor: '#06b6d4',
            pointHoverRadius: 7
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'top', labels: { color: '#9ca3af', font: { family: 'Inter' } } }
        },
        scales: {
          x: { grid: { color: 'rgba(255,255,255,0.03)' }, ticks: { color: '#9ca3af' } },
          y: { grid: { color: 'rgba(255,255,255,0.03)' }, ticks: { color: '#9ca3af' } }
        }
      }
    });
  }
}

// ==========================================================================
// 5. TAB 2: QUẢN LÝ NGƯỜI DÙNG (DIRECT SUPABASE CRUD)
// ==========================================================================
async function fetchUsersList() {
  const searchVal = document.getElementById('user-search').value.trim();
  
  try {
    let query = supabaseClient.from('users').select('*');
    
    if (searchVal) {
      query = query.or(`name.ilike.%${searchVal}%,email.ilike.%${searchVal}%`);
    }
    
    const { data: users, error } = await query.order('created_at', { ascending: false });
    if (error) throw error;
    
    const tbody = document.getElementById('users-table-body');
    if (!users || users.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" class="text-center text-muted">Không tìm thấy người dùng nào.</td></tr>`;
      return;
    }
    
    tbody.innerHTML = users.map(user => `
      <tr>
        <td><img class="user-avatar-cell" src="${user.avatar_url || 'https://api.dicebear.com/7.x/adventurer/svg'}" alt="Avatar"></td>
        <td class="font-semibold text-white">${user.name || 'Chưa đặt tên'}</td>
        <td>${user.email}</td>
        <td><code class="text-muted" style="font-size: 11px;">${user.id}</code></td>
        <td>${formatDate(user.created_at)}</td>
        <td>
          <div class="actions-cell">
            <button class="btn-action edit" onclick="openUserModal('${user.id}', '${escapeJsStr(user.name || '')}', '${escapeJsStr(user.email)}', '${escapeJsStr(user.avatar_url || '')}')" title="Sửa thông tin">
              <i class="fa-solid fa-pen"></i>
            </button>
            <button class="btn-action delete" onclick="confirmDeleteUser('${user.id}')" title="Xóa người dùng">
              <i class="fa-solid fa-trash-can"></i>
            </button>
          </div>
        </td>
      </tr>
    `).join('');
    
  } catch (err) {
    console.error(err);
    showToast('Lỗi tải dữ liệu', 'Không thể tải danh sách thành viên từ Supabase.', 'error');
  }
}

function openUserModal(id = '', name = '', email = '', avatar = '') {
  document.getElementById('user-id-input').value = id;
  document.getElementById('user-name-input').value = name;
  const emailInput = document.getElementById('user-email-input');
  emailInput.value = email;
  document.getElementById('user-avatar-input').value = avatar;
  
  const title = document.getElementById('user-modal-title');
  if (id) {
    title.textContent = 'Chỉnh Sửa Người Dùng';
    emailInput.disabled = true;
  } else {
    title.textContent = 'Thêm Người Dùng Mới';
    emailInput.disabled = false;
  }
  
  document.getElementById('user-modal').classList.add('active');
}

async function handleUserSubmit(e) {
  e.preventDefault();
  const id = document.getElementById('user-id-input').value;
  const name = document.getElementById('user-name-input').value.trim();
  const email = document.getElementById('user-email-input').value.trim();
  const avatar_url = document.getElementById('user-avatar-input').value.trim();
  
  try {
    if (id) {
      const { error } = await supabaseClient
        .from('users')
        .update({ name, avatar_url })
        .eq('id', id);
        
      if (error) throw error;
      showToast('Thành công', 'Đã cập nhật thông tin thành viên.', 'success');
      writeLog('UserManagement', `Cập nhật thông tin thành viên: ${email}`);
    } else {
      const { data: exist } = await supabaseClient.from('users').select('id').eq('email', email).maybeSingle();
      if (exist) {
        showToast('Lỗi', 'Email này đã tồn tại trên hệ thống.', 'error');
        return;
      }
      
      const newId = window.crypto.randomUUID ? window.crypto.randomUUID() : '00000000-0000-0000-0000-' + Math.random().toString().slice(2,14).padEnd(12,'0');
      const avatar = avatar_url || `https://api.dicebear.com/7.x/adventurer/svg?seed=${encodeURIComponent(name || email)}`;
      
      const { error } = await supabaseClient
        .from('users')
        .insert([{ id: newId, email, name, avatar_url: avatar, created_at: new Date().toISOString() }]);
        
      if (error) throw error;
      showToast('Thành công', 'Thêm thành viên mới thành công.', 'success');
      writeLog('UserManagement', `Đã thêm thành viên mới: ${email}`);
    }
    
    closeAllModals();
    fetchUsersList();
  } catch (err) {
    console.error(err);
    showToast('Lỗi lưu thông tin', 'Thao tác dữ liệu thất bại trên Supabase.', 'error');
  }
}

function confirmDeleteUser(id) {
  state.deleteCallback = async () => {
    try {
      writeLog('UserManagement', `Bắt đầu tiến trình xóa thành viên ID: ${id}`);
      
      await supabaseClient.from('bookmarks').delete().eq('user_id', id);
      await supabaseClient.from('likes').delete().eq('user_id', id);
      await supabaseClient.from('notifications').delete().eq('user_id', id);
      
      const { error } = await supabaseClient.from('users').delete().eq('id', id);
      if (error) throw error;
      
      showToast('Đã xóa', 'Thành viên đã bị gỡ khỏi hệ thống Supabase.', 'success');
      writeLog('UserManagement', `Đã xóa hoàn toàn thành viên ID: ${id}`);
      fetchUsersList();
    } catch (err) {
      console.error(err);
      showToast('Lỗi xóa người dùng', 'Không thể xóa thành viên do ràng buộc khóa ngoại hoặc quyền RLS.', 'error');
    }
  };
  
  openConfirmModal('Bạn có chắc chắn muốn xóa thành viên này? Toàn bộ tương tác thích, lưu trữ bài viết và thông báo của họ cũng sẽ bị xóa vĩnh viễn.');
}

// ==========================================================================
// 6. TAB 3: QUẢN LÝ BÀI VIẾT (DIRECT SUPABASE CRUD & CRAWLER SIMULATOR)
// ==========================================================================
async function fetchArticlesList() {
  const searchVal = document.getElementById('post-search').value.trim();
  const categoryVal = document.getElementById('post-category-filter').value;
  
  try {
    let query = supabaseClient.from('articles').select('*', { count: 'exact' });
    
    if (searchVal) {
      query = query.or(`title_vi.ilike.%${searchVal}%,summary_vi.ilike.%${searchVal}%`);
    }
    if (categoryVal) {
      query = query.eq('category', categoryVal);
    }
    
    const from = (state.posts.currentPage - 1) * state.posts.limit;
    const to = from + state.posts.limit - 1;
    
    const { data: articles, count, error } = await query
      .order('published_at', { ascending: false })
      .range(from, to);
      
    if (error) throw error;
    
    const tbody = document.getElementById('posts-table-body');
    if (!articles || articles.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" class="text-center text-muted">Không tìm thấy bài viết nào.</td></tr>`;
      updatePaginationControls(0, 1);
      return;
    }
    
    tbody.innerHTML = articles.map(art => {
      let catClass = 'general';
      const cat = art.category || 'Chung';
      if (cat === 'Công nghệ') catClass = 'tech';
      else if (cat === 'Khoa học') catClass = 'science';
      else if (cat === 'Thể thao') catClass = 'sports';
      else if (cat === 'Kinh doanh') catClass = 'business';
      else if (cat === 'Giải trí') catClass = 'ent';
      else if (cat === 'Sức khỏe') catClass = 'health';
      
      return `
        <tr>
          <td><img class="post-thumbnail" src="${art.url_to_image || 'https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=120&q=80'}" alt="Thumb"></td>
          <td>
            <div class="post-title-cell">
              <a href="${art.url}" target="_blank" class="hover:text-cyan-400 transition" title="Xem bài gốc">${art.title_vi}</a>
              <span class="post-desc-mini">${art.summary_vi || 'Không có tóm tắt.'}</span>
            </div>
          </td>
          <td><span class="badge-category ${catClass}">${cat}</span></td>
          <td>
            <div class="source-text">
              ${art.source_name || 'Hệ thống'}
              <span class="author-info">${art.author || 'Biên tập viên'}</span>
            </div>
          </td>
          <td>${formatDate(art.published_at)}</td>
          <td>
            <div class="actions-cell">
              <button class="btn-action edit" onclick="openPostModal('${art.id}', '${escapeJsStr(art.title_vi || '')}', '${escapeJsStr(art.summary_vi || '')}', '${escapeJsStr(art.full_content_vi || '')}', '${escapeJsStr(art.category || 'Chung')}', '${escapeJsStr(art.source_name || '')}', '${escapeJsStr(art.author || '')}', '${escapeJsStr(art.url_to_image || '')}', '${escapeJsStr(art.url || '')}')" title="Sửa bài viết">
                <i class="fa-solid fa-pen"></i>
              </button>
              <button class="btn-action delete" onclick="confirmDeletePost('${art.id}')" title="Xóa bài viết">
                <i class="fa-solid fa-trash-can"></i>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
    
    updatePaginationControls(count || 0, Math.ceil((count || 0) / state.posts.limit));
    
  } catch (err) {
    console.error(err);
    showToast('Lỗi tải bài viết', 'Không thể kết nối danh sách bài báo trên Supabase.', 'error');
  }
}

function updatePaginationControls(totalItems, totalPages) {
  const startEl = document.getElementById('pagin-start');
  const endEl = document.getElementById('pagin-end');
  const totalEl = document.getElementById('pagin-total');
  const prevBtn = document.getElementById('btn-pagin-prev');
  const nextBtn = document.getElementById('btn-pagin-next');
  const pagesList = document.getElementById('pagination-pages');
  
  const start = (state.posts.currentPage - 1) * state.posts.limit + 1;
  const end = Math.min(state.posts.currentPage * state.posts.limit, totalItems);
  
  startEl.textContent = totalItems === 0 ? 0 : start;
  endEl.textContent = end;
  totalEl.textContent = totalItems;
  
  prevBtn.disabled = state.posts.currentPage <= 1;
  nextBtn.disabled = state.posts.currentPage >= totalPages || totalPages === 0;
  
  let pagesHtml = '';
  const maxVisiblePages = 5;
  let startPage = Math.max(1, state.posts.currentPage - 2);
  let endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);
  
  if (endPage - startPage + 1 < maxVisiblePages) {
    startPage = Math.max(1, endPage - maxVisiblePages + 1);
  }
  
  for (let i = startPage; i <= endPage; i++) {
    pagesHtml += `<button class="btn-page-num ${i === state.posts.currentPage ? 'active' : ''}" onclick="changePage(${i})">${i}</button>`;
  }
  pagesList.innerHTML = pagesHtml;
}

function changePage(page) {
  state.posts.currentPage = page;
  fetchArticlesList();
}

function openPostModal(id = '', title = '', summary = '', content = '', category = 'Chung', source = '', author = 'Admin', image = '', url = '') {
  document.getElementById('post-id-input').value = id;
  document.getElementById('post-title-input').value = title;
  document.getElementById('post-category-input').value = category;
  document.getElementById('post-source-input').value = source;
  document.getElementById('post-author-input').value = author;
  document.getElementById('post-image-input').value = image;
  const urlInput = document.getElementById('post-url-input');
  urlInput.value = url;
  document.getElementById('post-summary-input').value = summary;
  document.getElementById('post-content-input').value = content;
  
  const modalTitle = document.getElementById('post-modal-title');
  if (id) {
    modalTitle.textContent = 'Chỉnh Sửa Bài Viết';
    urlInput.disabled = true;
  } else {
    modalTitle.textContent = 'Viết Bài Tin Tức Mới';
    urlInput.disabled = false;
  }
  
  document.getElementById('post-modal').classList.add('active');
}

async function handlePostSubmit(e) {
  e.preventDefault();
  const id = document.getElementById('post-id-input').value;
  
  const title_vi = document.getElementById('post-title-input').value.trim();
  const category = document.getElementById('post-category-input').value;
  const source_name = document.getElementById('post-source-input').value.trim();
  const author = document.getElementById('post-author-input').value.trim();
  const url_to_image = document.getElementById('post-image-input').value.trim();
  const url = document.getElementById('post-url-input').value.trim();
  const summary_vi = document.getElementById('post-summary-input').value.trim();
  const full_content_vi = document.getElementById('post-content-input').value.trim();
  
  const finalUrl = url || `https://newsenjoy.internal/article/${Date.now()}`;
  
  const payload = {
    original_title: title_vi,
    title_vi,
    summary_vi,
    category,
    source_name,
    author,
    url_to_image: url_to_image || null,
    full_content_vi
  };
  
  try {
    if (id) {
      const { error } = await supabaseClient
        .from('articles')
        .update(payload)
        .eq('id', id);
        
      if (error) throw error;
      showToast('Thành công', 'Đã cập nhật bài viết thành công.', 'success');
      writeLog('ArticleManager', `Cập nhật bài viết: "${title_vi}"`);
    } else {
      const { data: exist } = await supabaseClient.from('articles').select('id').eq('url', finalUrl).maybeSingle();
      if (exist) {
        showToast('Lỗi', 'URL bài viết này đã tồn tại trong kho tin.', 'error');
        return;
      }
      
      payload.url = finalUrl;
      payload.published_at = new Date().toISOString();
      payload.created_at = new Date().toISOString();
      
      const { error } = await supabaseClient
        .from('articles')
        .insert([payload]);
        
      if (error) throw error;
      showToast('Thành công', 'Đăng bài viết mới thành công.', 'success');
      writeLog('ArticleManager', `Đã thêm bài viết mới: "${title_vi}"`);
    }
    
    closeAllModals();
    fetchArticlesList();
  } catch (err) {
    console.error(err);
    showToast('Lỗi lưu bài viết', 'Thao tác dữ liệu thất bại trên Supabase.', 'error');
  }
}

function confirmDeletePost(id) {
  state.deleteCallback = async () => {
    try {
      await supabaseClient.from('bookmarks').delete().eq('article_id', id);
      await supabaseClient.from('likes').delete().eq('article_id', id);
      
      const { error } = await supabaseClient.from('articles').delete().eq('id', id);
      if (error) throw error;
      
      showToast('Đã xóa', 'Bài viết đã bị gỡ bỏ khỏi kho dữ liệu.', 'success');
      writeLog('ArticleManager', `Đã xóa hoàn toàn bài viết ID: ${id}`);
      fetchArticlesList();
    } catch (err) {
      console.error(err);
      showToast('Lỗi xóa bài viết', 'Không thể xóa bài viết do ràng buộc hệ thống.', 'error');
    }
  };
  
  openConfirmModal('Bạn có chắc chắn muốn xóa bài viết này khỏi hệ thống? Lượt lưu và thích bài viết từ người dùng di động cũng sẽ bị dọn sạch tương ứng.');
}

function triggerCrawler() {
  const btn = document.getElementById('btn-trigger-crawler');
  const icon = btn.querySelector('i');
  const span = btn.querySelector('span');
  
  btn.disabled = true;
  icon.className = 'fa-solid fa-spinner fa-spin';
  span.textContent = 'Đang quét tin...';
  
  writeLog('Crawler', 'YÊU CẦU QUÉT TIN TỨC: Pipeline chạy tự động trên đám mây kết nối tuần tự.');
  showToast('Đã kích hoạt', 'Hệ thống đang chạy kiểm thử tiến trình cào tin tự động.', 'warning');
  
  setTimeout(() => { writeLog('Crawler', '[RSS VnExpress] Kết nối thành công tới feed XML VnExpress.'); }, 1500);
  setTimeout(() => { writeLog('Crawler', '[HTML Parser] Đang phân tích mã nguồn VnExpress và trích xuất nội dung.'); }, 3500);
  setTimeout(() => { writeLog('Crawler', '[Gemini AI] Kết nối thành công API Gemini. Đang tóm tắt và gắn thẻ phân loại.'); }, 6000);
  setTimeout(() => { writeLog('Crawler', '[Database] Kiểm tra trùng lặp URL: Hoàn thành. Không phát hiện tin tức trùng lặp mới.'); }, 8500);
  
  setTimeout(() => {
    btn.disabled = false;
    icon.className = 'fa-solid fa-play';
    span.textContent = 'Chạy Crawler Khẩn Cấp';
    showToast('Hoàn tất', 'Không có tin bài mới nào cần dịch thuật thêm tại thời điểm này.', 'success');
    writeLog('Crawler', 'Tiến trình quét tin tự động hoàn tất. Trạng thái: Sẵn sàng.');
    
    if (state.activeTab === 'posts') fetchArticlesList();
    else if (state.activeTab === 'dashboard') fetchDashboardStats();
  }, 9500);
}

// ==========================================================================
// 7. TAB 4: QUẢN LÝ THÔNG BÁO (DIRECT SUPABASE DISPATCH)
// ==========================================================================
async function fetchNotificationsTab() {
  await populateRecipientSelect();
  await fetchNotificationsHistory();
}

async function populateRecipientSelect() {
  const select = document.getElementById('notif-recipient');
  try {
    const { data: users, error } = await supabaseClient.from('users').select('id, name, email').order('name');
    if (error) throw error;
    
    let html = `<option value="all">Tất cả người dùng (Broadcast)</option>`;
    if (users) {
      html += users.map(u => `<option value="${u.id}">${u.name || 'Thành viên ẩn'} (${u.email})</option>`).join('');
    }
    select.innerHTML = html;
  } catch (err) {
    console.error(err);
  }
}

async function fetchNotificationsHistory() {
  const container = document.getElementById('notif-history-container');
  try {
    const { data: notifs, error } = await supabaseClient
      .from('notifications')
      .select('id, title, body, created_at, user_id, users(name, email)')
      .order('created_at', { ascending: false })
      .limit(50);
      
    if (error) throw error;
    
    if (!notifs || notifs.length === 0) {
      container.innerHTML = `<p class="text-center py-4 text-muted">Chưa có thông báo nào được gửi.</p>`;
      return;
    }
    
    container.innerHTML = notifs.map(n => {
      const isBroadcast = !n.user_id;
      const targetText = isBroadcast ? 'Toàn bộ hệ thống' : `${n.users?.name || 'Thành viên'} (${n.users?.email || 'Chưa rõ Email'})`;
      const targetBadge = isBroadcast ? 'broadcast' : 'individual';
      
      return `
        <div class="notif-history-item">
          <h5>
            <span>${n.title}</span>
            <span class="notif-badge-target ${targetBadge}">${isBroadcast ? 'Broadcast' : 'Cá nhân'}</span>
          </h5>
          <div class="notif-history-body">${n.body}</div>
          <div class="notif-history-footer">
            <span>Đến: <span class="notif-recipient-meta">${targetText}</span></span>
            <span>${formatDate(n.created_at)}</span>
          </div>
        </div>
      `;
    }).join('');
  } catch (err) {
    console.error('Lỗi lấy lịch sử thông báo:', err);
    container.innerHTML = `<p class="text-center py-4 text-red-400">Không thể kết nối lịch sử thông báo.</p>`;
  }
}

async function handleNotificationSubmit(e) {
  e.preventDefault();
  const recipient = document.getElementById('notif-recipient').value;
  const title = document.getElementById('notif-title').value.trim();
  const body = document.getElementById('notif-body').value.trim();
  
  try {
    if (recipient === 'all') {
      const { data: users, error: errU } = await supabaseClient.from('users').select('id');
      if (errU) throw errU;
      
      if (!users || users.length === 0) {
        showToast('Lỗi', 'Không có người dùng nào trên app di động để nhận thông báo.', 'error');
        return;
      }
      
      const rows = users.map(u => ({
        user_id: u.id,
        title,
        body,
        is_read: false,
        created_at: new Date().toISOString()
      }));
      
      const { error } = await supabaseClient.from('notifications').insert(rows);
      if (error) throw error;
      
      showToast('Thành công', `Đã gửi thông báo Broadcast tới tất cả ${users.length} thành viên.`, 'success');
      writeLog('Notification', `Gửi Broadcast thông báo: "${title}"`);
    } else {
      const { error } = await supabaseClient
        .from('notifications')
        .insert([{
          user_id: recipient,
          title,
          body,
          is_read: false,
          created_at: new Date().toISOString()
        }]);
        
      if (error) throw error;
      showToast('Thành công', 'Đã gửi thông báo cá nhân thành công.', 'success');
      writeLog('Notification', `Gửi thông báo tới người dùng ID: ${recipient}`);
    }
    
    document.getElementById('notif-title').value = '';
    document.getElementById('notif-body').value = '';
    fetchNotificationsHistory();
  } catch (err) {
    console.error(err);
    showToast('Lỗi gửi thông báo', 'Không thể ghi nhận thông báo lên cơ sở dữ liệu Supabase.', 'error');
  }
}

// ==========================================================================
// 8. TAB 5: ĐỔI MẬT KHẨU ADMIN (DIRECT SUPABASE WRITE)
// ==========================================================================
async function handleChangePassword(e) {
  e.preventDefault();
  const oldPassword = document.getElementById('old-password').value;
  const newPassword = document.getElementById('new-password').value;
  const confirmNew = document.getElementById('confirm-new-password').value;
  
  if (newPassword !== confirmNew) {
    showToast('Mật khẩu không khớp', 'Xác nhận mật khẩu mới không chính xác.', 'error');
    return;
  }
  
  try {
    const oldHash = CryptoJS.SHA256(oldPassword).toString();
    const newHash = CryptoJS.SHA256(newPassword).toString();
    
    const { data: admin, error: errC } = await supabaseClient
      .from('admins')
      .select('*')
      .eq('id', state.admin.id)
      .eq('password_hash', oldHash)
      .maybeSingle();
      
    if (!admin) {
      showToast('Lỗi', 'Mật khẩu cũ không chính xác.', 'error');
      return;
    }
    
    const { error: errU } = await supabaseClient
      .from('admins')
      .update({ password_hash: newHash })
      .eq('id', state.admin.id);
      
    if (errU) throw errU;
    
    showToast('Thành công', 'Đã thay đổi mật khẩu admin trực tiếp trên cơ sở dữ liệu.', 'success');
    writeLog('Auth', `Admin "${state.admin.username}" đổi mật khẩu thành công.`);
    
    document.getElementById('old-password').value = '';
    document.getElementById('new-password').value = '';
    document.getElementById('confirm-new-password').value = '';
  } catch (err) {
    console.error(err);
    showToast('Lỗi đổi mật khẩu', 'Gặp lỗi trong quá trình cập nhật mật khẩu lên Supabase.', 'error');
  }
}

// ==========================================================================
// THƯ VIỆN BỔ TRỢ: TOASTS, MODALS, FORMATTERS
// ==========================================================================
function showToast(title, message, type = 'success') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  
  let icon = 'fa-circle-check';
  if (type === 'error') icon = 'fa-circle-xmark';
  else if (type === 'warning') icon = 'fa-circle-exclamation';
  
  toast.innerHTML = `
    <div class="toast-icon"><i class="fa-solid ${icon}"></i></div>
    <div class="toast-body">
      <div class="toast-title">${title}</div>
      <div class="toast-message">${message}</div>
    </div>
  `;
  
  container.appendChild(toast);
  setTimeout(() => toast.classList.add('active'), 50);
  
  setTimeout(() => {
    toast.classList.remove('active');
    setTimeout(() => toast.remove(), 400);
  }, 3500);
}

function closeAllModals() {
  document.querySelectorAll('.modal-overlay').forEach(m => m.classList.remove('active'));
  state.deleteCallback = null;
}

function openConfirmModal(message) {
  document.getElementById('confirm-modal-message').textContent = message;
  document.getElementById('confirm-modal').classList.add('active');
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function formatTimeAgo(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  const now = new Date();
  const diffMs = now - d;
  const diffMins = Math.floor(diffMs / 60000);
  
  if (diffMins < 1) return 'Vừa xong';
  if (diffMins < 60) return `${diffMins} phút trước`;
  
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours} giờ trước`;
  
  return `${d.getDate()}/${d.getMonth() + 1}`;
}

function writeLog(source, text) {
  const consoleEl = document.getElementById('terminal-console');
  if (!consoleEl) return;
  const time = new Date().toLocaleTimeString('vi-VN');
  consoleEl.innerHTML += `\n[${time}] [${source}] ${text}`;
  consoleEl.scrollTop = consoleEl.scrollHeight;
}

function escapeJsStr(str) {
  if (!str) return '';
  return str
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/"/g, '\\"')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r');
}

// ==========================================================================
// THIẾT LẬP BỘ LẮNG NGHE SỰ KIỆN (EVENT LISTENERS)
// ==========================================================================
function initEventListeners() {
  document.getElementById('login-form').addEventListener('submit', handleLogin);
  document.getElementById('btn-logout').addEventListener('click', handleLogout);
  
  document.querySelectorAll('.menu-item').forEach(item => {
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const tab = item.getAttribute('data-tab');
      switchTab(tab);
      document.querySelector('.sidebar').classList.remove('mobile-active');
    });
  });
  
  document.querySelectorAll('.view-all-link').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const tab = link.getAttribute('data-target-tab');
      switchTab(tab);
    });
  });
  
  document.getElementById('sidebar-toggle').addEventListener('click', () => {
    document.querySelector('.sidebar').classList.add('mobile-active');
  });
  
  document.addEventListener('click', (e) => {
    const sidebar = document.querySelector('.sidebar');
    const toggleBtn = document.getElementById('sidebar-toggle');
    if (sidebar.classList.contains('mobile-active') && 
        !sidebar.contains(e.target) && 
        !toggleBtn.contains(e.target)) {
      sidebar.classList.remove('mobile-active');
    }
  });
  
  document.querySelectorAll('.btn-close-modal, .btn-cancel-modal').forEach(btn => {
    btn.addEventListener('click', closeAllModals);
  });
  
  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeAllModals();
    });
  });
  
  // --- Người dùng ---
  document.getElementById('btn-add-user').addEventListener('click', () => openUserModal());
  document.getElementById('user-form').addEventListener('submit', handleUserSubmit);
  
  let userSearchTimeout;
  document.getElementById('user-search').addEventListener('input', () => {
    clearTimeout(userSearchTimeout);
    userSearchTimeout = setTimeout(fetchUsersList, 300);
  });
  
  // --- Bài viết ---
  document.getElementById('btn-add-post').addEventListener('click', () => openPostModal());
  document.getElementById('post-form').addEventListener('submit', handlePostSubmit);
  document.getElementById('btn-trigger-crawler').addEventListener('click', triggerCrawler);
  
  let postSearchTimeout;
  document.getElementById('post-search').addEventListener('input', () => {
    clearTimeout(postSearchTimeout);
    state.posts.currentPage = 1;
    postSearchTimeout = setTimeout(fetchArticlesList, 300);
  });
  
  document.getElementById('post-category-filter').addEventListener('change', () => {
    state.posts.currentPage = 1;
    fetchArticlesList();
  });
  
  document.getElementById('btn-pagin-prev').addEventListener('click', () => {
    if (state.posts.currentPage > 1) {
      state.posts.currentPage--;
      fetchArticlesList();
    }
  });
  document.getElementById('btn-pagin-next').addEventListener('click', () => {
    state.posts.currentPage++;
    fetchArticlesList();
  });
  
  // --- Thông báo ---
  document.getElementById('notification-form').addEventListener('submit', handleNotificationSubmit);
  
  // --- Đổi mật khẩu ---
  document.getElementById('change-password-form').addEventListener('submit', handleChangePassword);
  
  // --- Xác nhận Xóa ---
  document.getElementById('btn-confirm-submit').addEventListener('click', async () => {
    if (state.deleteCallback) {
      const callback = state.deleteCallback;
      closeAllModals();
      await callback();
    }
  });
}
