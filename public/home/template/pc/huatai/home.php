<link rel="stylesheet" href="/home/template/pc/huatai/css/home.css?v=ht20261023" />
</head>

<body>
    <div id="mainLoading">
        <div class="ddr ddr1"></div>
        <div class="ddr ddr2"></div>
        <div class="ddr ddr3"></div>
        <div class="ddr ddr4"></div>
        <div class="ddr ddr5"></div>
    </div>

    <div class="home template">
        <el-container>
            <aside-menu></aside-menu>
            <el-container>
                <top-menu></top-menu>
                <el-main class="ht-main">
                    <!-- 欢迎条 -->
                    <section class="ht-welcome">
                        <div class="ht-welcome-left">
                            <div class="ht-avatar" id="htAvatar">用</div>
                            <div class="ht-welcome-copy">
                                <h2 class="ht-welcome-title">欢迎回来，<span id="htUserName">用户</span></h2>
                                <div class="ht-welcome-sub">账户 ID #<span id="htUserId">-</span> · 个人账户</div>
                            </div>
                        </div>
                        <div class="ht-welcome-actions">
                            <button type="button" class="ht-btn" id="htRefresh">刷新</button>
                            <button type="button" class="ht-btn ht-btn-primary" id="htAccount">账户设置</button>
                        </div>
                    </section>

                    <!-- 指标卡片 -->
                    <section class="ht-metrics">
                        <div class="ht-metric">
                            <div class="ht-metric-icon ht-icon-blue"><i class="iconfont icon-a-4"></i></div>
                            <div class="ht-metric-body">
                                <div class="ht-metric-label">可用余额</div>
                                <div class="ht-metric-value" id="htCredit">--</div>
                                <div class="ht-metric-desc">账户当前可用额度</div>
                            </div>
                        </div>
                        <div class="ht-metric">
                            <div class="ht-metric-icon ht-icon-indigo"><i class="iconfont icon-a-7"></i></div>
                            <div class="ht-metric-body">
                                <div class="ht-metric-label">使用中产品</div>
                                <div class="ht-metric-value" id="htUsing">--</div>
                                <div class="ht-metric-desc">已开通或使用中的云资源</div>
                            </div>
                        </div>
                        <div class="ht-metric">
                            <div class="ht-metric-icon ht-icon-orange"><i class="iconfont icon-a-20"></i></div>
                            <div class="ht-metric-body">
                                <div class="ht-metric-label">未支付订单</div>
                                <div class="ht-metric-value" id="htUnpaid">--</div>
                                <div class="ht-metric-desc">待付款或待处理订单</div>
                            </div>
                        </div>
                        <div class="ht-metric">
                            <div class="ht-metric-icon ht-icon-green"><i class="iconfont icon-a-18"></i></div>
                            <div class="ht-metric-body">
                                <div class="ht-metric-label">待处理工单</div>
                                <div class="ht-metric-value" id="htTickets">--</div>
                                <div class="ht-metric-desc">待接单、待回复和处理中</div>
                            </div>
                        </div>
                    </section>

                    <!-- 产品服务 -->
                    <section class="ht-card">
                        <header class="ht-card-head">
                            <h3>产品服务</h3>
                            <a class="ht-link" href="/productList.htm">查看全部</a>
                        </header>
                        <div class="ht-tabs" id="htTabs"></div>
                        <div class="ht-table-wrap">
                            <table class="ht-table">
                                <thead>
                                    <tr>
                                        <th>产品名</th>
                                        <th>到期时间</th>
                                        <th class="ht-right">状态</th>
                                    </tr>
                                </thead>
                                <tbody id="htHostRows">
                                    <tr><td colspan="3" class="ht-empty">加载中…</td></tr>
                                </tbody>
                            </table>
                        </div>
                    </section>

                    <div class="ht-row">
                        <!-- 产品订单 -->
                        <section class="ht-card ht-col-7">
                            <header class="ht-card-head">
                                <h3>产品订单</h3>
                                <a class="ht-link" href="/finance.htm">查看全部</a>
                            </header>
                            <div class="ht-order-list" id="htOrders">
                                <div class="ht-empty">加载中…</div>
                            </div>
                        </section>

                        <!-- 工单处理 -->
                        <section class="ht-card ht-col-5">
                            <header class="ht-card-head">
                                <h3>工单处理</h3>
                                <a class="ht-link" href="/plugin/27/ticket.htm">查看全部</a>
                            </header>
                            <div class="ht-ticket-list" id="htTicketList">
                                <div class="ht-empty">加载中…</div>
                            </div>
                            <div class="ht-ticket-actions">
                                <a class="ht-btn" href="/plugin/27/ticket.htm">查看全部</a>
                                <a class="ht-btn ht-btn-primary" href="/plugin/27/ticket.htm">+ 创建工单</a>
                            </div>
                        </section>
                    </div>

                    <div class="ht-row">
                        <!-- 快捷操作 -->
                        <section class="ht-card ht-col-5">
                            <header class="ht-card-head">
                                <h3>快捷操作</h3>
                            </header>
                            <div class="ht-quick">
                                <a class="ht-quick-item" href="/cart/goodsList.htm">
                                    <span class="ht-quick-copy"><strong>购买云服务器</strong><small>进入云服务器选购</small></span>
                                    <span class="ht-quick-badge">云产品</span>
                                </a>
                                <a class="ht-quick-item" href="/finance.htm">
                                    <span class="ht-quick-copy"><strong>账户充值</strong><small>充值并查看流水</small></span>
                                    <span class="ht-quick-badge">财务</span>
                                </a>
                                <a class="ht-quick-item" href="/finance.htm">
                                    <span class="ht-quick-copy"><strong>订单中心</strong><small>处理待支付订单</small></span>
                                    <span class="ht-quick-badge">订单</span>
                                </a>
                                <a class="ht-quick-item" href="/plugin/27/ticket.htm">
                                    <span class="ht-quick-copy"><strong>创建工单</strong><small>向支持团队求助</small></span>
                                    <span class="ht-quick-badge">售后</span>
                                </a>
                                <a class="ht-quick-item" href="/account.htm">
                                    <span class="ht-quick-copy"><strong>账户设置</strong><small>管理资料与账户安全</small></span>
                                    <span class="ht-quick-badge">账户</span>
                                </a>
                            </div>
                        </section>

                        <!-- 公告与帮助 -->
                        <section class="ht-card ht-col-7">
                            <header class="ht-card-head">
                                <h3>公告与帮助</h3>
                                <a class="ht-link" href="/plugin/26/helpTotal.htm">帮助中心</a>
                            </header>
                            <div class="ht-notice-list" id="htNotices">
                                <div class="ht-empty">加载中…</div>
                            </div>
                        </section>
                    </div>
                </el-main>
            </el-container>
        </el-container>
    </div>

    <script src="/home/template/pc/huatai/js/home.js?v=ht20261023"></script>
