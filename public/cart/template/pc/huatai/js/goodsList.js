(function (window, undefined) {
  var old_onload = window.onload;
  window.onload = function () {
    const template = document.getElementsByClassName("template")[0];
    Vue.prototype.lang = window.lang;
    new Vue({
      components: {
        asideMenu,
        topMenu,
        scrollText,
        discountCode,
        eventCode,
      },
      created() {
        window.addEventListener("scroll", this.scrollBottom);
        // 监听 页面点击事件 用于关闭 isShowSuffixBox
        document.addEventListener("click", (e) => {
          const classNameArr = [
            "suffix-list",
            "suffix-box",
            "suffix-item",
            "suffix-item suffix-active",
            "el-icon-arrow-down select-btn",
          ];
          if (!classNameArr.includes(e.target.className)) {
            this.isShowSuffixBox = false;
          }
        });

        this.getCommonData();
        this.getCarList();

        sessionStorage.removeItem("product_information");
        this.fpg_id = this.getQuery("fpg_id") * 1;
        this.spg_id = this.getQuery("spg_id") * 1;
        this.host_id = this.getQuery("host_id") * 1;
        this.domainInput = this.getQuery("domain");
      },
      mounted() {
        const addons_js_arr = JSON.parse(
          document.querySelector("#addons_js").getAttribute("addons_js")
        ); // 插件列表
        const arr = addons_js_arr.map((item) => {
          return item.name;
        });
        if (arr.includes("EventPromotion")) {
          // 开启活动满减
          this.isShowFull = true;
        }
        // 是否开启优惠码
        this.hasDiscount = arr.includes("PromoCode");
        // 是否开启用户等级
        this.isShowLevel = arr.includes("IdcsmartClientLevel");
        this.initData();
      },
      updated() {
        // 关闭loading
        document.getElementById("mainLoading").style.display = "none";
        document.getElementsByClassName("template")[0].style.display = "block";
      },
      destroyed() {
        window.removeEventListener("scroll", this.scrollBottom);
      },
      data() {
        return {
          isShowView: false,
          searchValue: "", // 搜索内容
          searchLoading: false,
          select_first_obj: {
            id: "", // 一级分组ID
            type: "", // 一级分组类型
          }, // 选中的一级分类对象
          select_second_obj: {
            id: "", // 二级分组ID
            type: "", // 二级分组类型
            description: "", // 二级分组描述
          }, // 选中的一级分类对象
          first_group_list: [], // 一级分类数组
          second_group_list: [], // 二级分类数组
          commonData: {},
          scrollDisabled: false,
          secondLoading: false, // 二级分类加载
          goodSLoading: false,
          goodsListRequestId: 0, // 商品列表请求序号,用于忽略过期响应
          secondGroupRequestId: 0, // 二级分组请求序号,用于忽略过期响应
          goodsParmas: {
            keywords: "", // 关键字,搜索范围:商品ID,商品名,描述
            id: "", // 二级分组ID
            page: 1, // 页数
            limit: 12, // 每页条数
          },
          goodsList: [], // 商品列表数组
          regType: "1",
          domainInput: "",
          selectSuffix: "",
          isAllCheck: false,
          isShowFull: false,
          suffixList: [],
          domainList: [],
          isSearching: false,
          isShowSuffixBox: false,
          carList: [],
          checkList: [],
          product_id: "",
          isCarLoading: false,
          isIndeterminate: false,
          isBatchIndeterminate: false,
          isBatchAllCheck: false,
          batchLoading: false,
          addAllLoading: false,
          textarea2: "",
          batchCheckGroup: [],
          availList: [],
          unavailList: [],
          faillList: [],
          activeNames: [],
          domainConfig: {},
          isShowUpload: false,
          fileName: "",
          fileContent: "",
          originalPrice: 0.0,
          /* 传参搜索 */
          fpg_id: "",
          spg_id: "",
          host_id: "",
          isShowFilrer: false,
          selectFilterSuffix: [],
          // #region SSL 证书相关数据
          sslLoading: false,             // 产品列表加载状态
          sslBrands: [],                 // 品牌列表
          sslCertTypes: [],              // 可用证书类型列表
          sslProducts: [],               // 产品列表
          sslSelectedProduct: null,      // 当前选中的产品
          sslSelectedProductId: null,    // 当前选中的产品ID（用于radio）
          sslDomainType: 'single',       // 域名类型: single/multi/wildcard/ip
          sslCertType: 'DV',             // 证书类型: DV/OV/EV
          sslBrandId: null,              // 品牌ID
          sslSanCount: 0,                // 多域名数量
          sslWildcardCount: 0,           // 通配符数量
          sslYears: 1,                   // 订购年限
          sslQty: 1,                     // 订购数量
          // SSL 价格相关
          sslTotalPrice: 0,              // 原价
          sslCalcTotalPrice: 0,          // 折后总价
          sslDiscount: 0,                // 优惠码折扣
          sslLevelNum: 0,                // 等级折扣
          sslEventDiscount: 0,           // 活动折扣
          sslLoadingPrice: false,        // 价格计算加载状态
          sslPromo: {                    // 优惠参数
            scene: "new",
            promo_code: "",
            billing_cycle_time: "",
            event_promotion: "",
          },
          sslEventData: {                // 活动数据
            id: "",
            discount: 0,
          },
          sslPreview: [],                // 配置费用明细
          hasDiscount: false,            // 是否开启优惠码插件
          isShowLevel: false,            // 是否开启用户等级插件
          isShowFull: false,             // 是否开启活动插件
          // 固定选项
          domainTypeOptions: [
            { label: lang.ssl_text_single, value: 'single' },
            { label: lang.ssl_text_multi, value: 'multi' },
            { label: lang.ssl_text_wildcard, value: 'wildcard' },
            { label: 'IP', value: 'ip' }
          ],
          certTypeOptions: [
            { label: 'DV', value: 'DV' },
            { label: 'OV', value: 'OV' },
            { label: 'EV', value: 'EV' }
          ],
          disabledJump: false, // 禁用跳转
          // #endregion
        };
      },
      filters: {
        formateTime(time) {
          if (time && time !== 0) {
            return formateDate(time * 1000);
          } else {
            return "--";
          }
        },
      },
      computed: {
        // 当前类型：'normal' | 'domain' | 'ssl'
        currentType() {
          const type = this.select_second_obj.type;
          return type || 'normal';
        },
        // 是否为普通商品类型
        isNormal() {
          return this.currentType === 'normal';
        },
        // 是否为域名类型
        isDomain() {
          return this.currentType === 'domain';
        },
        // 是否为SSL类型
        isSsl() {
          return this.currentType === 'ssl';
        },
        // 计算购物车选中的商品的总价
        totalMoneyCalc() {
          let total = 0;
          this.carList.forEach((item) => {
            if (this.checkList.includes(item.positions)) {
              total += this.priceCalc(item) * 1000;
            }
          });
          const firstDiscount = this.carList.filter(
            (item) => this.checkList[0] === item.positions
          );
          let domainDiscount = 0;
          if (firstDiscount.length > 0) {
            domainDiscount = firstDiscount[0]?.priceArr[0]?.discount;
          }
          this.originalPrice = (total / 1000).toFixed(2);
          let temp = (total - domainDiscount * 1000) / 1000;
          if (isNaN(temp)) {
            temp = 0.0;
          }
          return temp;
        },
        showDomainList() {
          return (
            this.domainList.filter((item) => {
              return (
                item.avail === 0 ||
                (item.avail === 1 && item.priceArr.length > 0)
              );
            }) || []
          );
        },
        // 是否登录
        isLogin() {
          return window.localStorage.jwt ? true : false;
        },
        calcDomainList() {
          if (this.selectFilterSuffix.length === 0) {
            return this.showDomainList;
          } else {
            return this.showDomainList.filter((item) => {
              return this.selectFilterSuffix.includes(
                this.getDomainSuffix(item.name).suffix
              );
            });
          }
        },
        fillterDomainSuffix() {
          // 根据域名后缀分类
          return [
            ...new Set(
              this.showDomainList.map((item) => {
                return this.getDomainSuffix(item.name).suffix;
              })
            ),
          ];
        },
        showOriginal() {
          const firstDiscount = this.carList.filter(
            (item) => this.checkList[0] === item.positions
          );
          const domainDiscount = firstDiscount[0]?.priceArr[0]?.discount;
          if (this.checkList.length > 0 && domainDiscount > 0) {
            return true;
          } else {
            return false;
          }
        },
      },
      methods: {
        // #region SSL 证书相关方法
        // 获取 SSL 品牌列表
        async getSslBrands() {
          try {
            const res = await brandList();
            this.sslBrands = res.data.data.list || [];
            // 默认选中第一个品牌
            if (this.sslBrands.length > 0) {
              this.sslBrandId = this.sslBrands[0].id;
            }
            // 获取产品列表
            this.getSslProducts();
          } catch (error) {
            this.$message.error(error.data?.msg || lang.ssl_get_brands_failed || '获取品牌列表失败');
          }
        },
        // 获取 SSL 产品列表
        async getSslProducts() {
          this.sslLoading = true;
          try {
            const params = {
              cert_type: this.sslCertType,
              brand_id: this.sslBrandId,
              domain_type: this.sslDomainType,
            };
            const res = await sslProductList(params);
            const data = res.data.data;
            this.sslProducts = data.products || [];
            this.sslCertTypes = data.cert_types || [];
            this.sslBrands = data.brands || this.sslBrands;
            // 默认选中第一个产品
            if (this.sslProducts.length > 0) {
              this.selectSslProduct(this.sslProducts[0]);
            } else {
              this.sslSelectedProduct = null;
              this.sslSelectedProductId = null;
            }
          } catch (error) {
            this.$message.error(error.data?.msg || lang.ssl_get_products_failed || '获取产品列表失败');
          } finally {
            this.sslLoading = false;
          }
        },
        // 选择 SSL 产品
        selectSslProduct(product) {
          this.sslSelectedProduct = product;
          this.sslSelectedProductId = product?.id || null;
          // 初始化计数器
          const minSan = product?.min_san_count || 0;
          const showSan = product?.support_standard === 1 && product?.support_san === 1;
          const showWildcard = product?.support_wildcard === 1;
          if (showSan) {
            // 显示多域名时，min_san_count 赋给 sslSanCount
            this.sslSanCount = minSan;
            this.sslWildcardCount = 0;
          } else if (showWildcard) {
            // 不显示多域名但显示通配符时，min_san_count 赋给 sslWildcardCount
            this.sslSanCount = 0;
            this.sslWildcardCount = minSan;
          } else {
            // 都不显示时，都设为0
            this.sslSanCount = 0;
            this.sslWildcardCount = 0;
          }
          // 默认选中第一个年限
          if (product?.prices && product.prices.length > 0) {
            this.sslYears = product.prices[0].years;
          }
          // 重置优惠码和活动
          this.sslPromo.promo_code = "";
          this.sslPromo.event_promotion = "";
          this.sslEventData.id = "";
          this.sslDiscount = 0;
          this.sslEventDiscount = 0;
          // 重置价格，避免旧价格影响活动插件计算
          this.sslTotalPrice = 0;
          this.sslCalcTotalPrice = 0;
          // 延迟计算价格，避免和 event-code 组件的 billing_cycle_time 变化冲突
          this.$nextTick(() => {
            this.calcSslPrice();
          });
        },
        // 通配符数量变化
        handleWildcardChange(val) {
          const product = this.sslSelectedProduct;
          if (!product) return;
          const minSanCount = product.min_san_count || 0;
          const maxDomain = product.max_domain || 0;
          const showSan = product.support_standard === 1 && product.support_san === 1;
          const total = val + this.sslSanCount;
          if (showSan) {
            // san 支持时，此消彼长
            if (total < minSanCount) {
              const need = minSanCount - val;
              this.sslSanCount = Math.min(need, maxDomain);
            }
          } else {
            // san 不支持时，wildcard 不能低于 min_san_count
            if (val < minSanCount) {
              this.sslWildcardCount = minSanCount;
            }
          }
          // 重置价格后重新计算，避免活动插件使用旧价格
          this.sslTotalPrice = 0;
          this.$nextTick(() => {
            this.calcSslPrice();
          });
        },
        // 多域名数量变化
        handleSanChange(val) {
          const product = this.sslSelectedProduct;
          if (!product) return;
          const minSanCount = product.min_san_count || 0;
          const maxDomain = product.max_domain || 0;
          const showWildcard = product.support_wildcard === 1;
          const total = val + this.sslWildcardCount;
          if (showWildcard) {
            // wildcard 支持时，此消彼长
            if (total < minSanCount) {
              const need = minSanCount - val;
              this.sslWildcardCount = Math.min(need, maxDomain);
            }
          } else {
            // wildcard 不支持时，san 不能低于 min_san_count
            if (val < minSanCount) {
              this.sslSanCount = minSanCount;
            }
          }
          // 重置价格后重新计算，避免活动插件使用旧价格
          this.sslTotalPrice = 0;
          this.$nextTick(() => {
            this.calcSslPrice();
          });
        },
        // 订购年限变化
        handleSslYearsChange() {
          // 重置价格后重新计算，避免活动插件使用旧价格
          this.sslTotalPrice = 0;
          this.$nextTick(() => {
            this.calcSslPrice();
          });
        },
        // 订购数量变化
        handleSslQtyChange() {
          // 重置价格后重新计算，避免活动插件使用旧价格
          this.sslTotalPrice = 0;
          this.$nextTick(() => {
            this.calcSslPrice();
          });
        },

        // 计算 SSL 价格
        async calcSslPrice() {
          if (!this.sslSelectedProduct) return;
          this.sslLoadingPrice = true;
          try {
            let params = {
              id: this.product_id,
              config_options: {
                ssl_product_id: this.sslSelectedProduct.id,
                wildcard_count: this.sslWildcardCount,
                san_count: this.sslSanCount,
                years: this.sslYears,
                event_promotion: this.sslPromo.event_promotion,
                promo_code: this.sslPromo.promo_code,
              },
              qty: this.sslQty,
            };
            // 处理 max_domain === 0 的情况
            if (this.sslSelectedProduct?.max_domain === 0) {
              params.config_options.wildcard_count = 0;
              params.config_options.san_count = 0;
            }
            const res = await calcPrice(params);
            const newPrice = res.data.data.price * 1;
            // 只有当价格真正变化时才更新，避免触发不必要的 watcher
            if (Math.abs(this.sslTotalPrice - newPrice) > 0.01) {
              this.sslTotalPrice = newPrice;
            }
            this.disabledJump = Number(res.data.data?.price || 0) === 0 ? true : false;
            this.sslCalcTotalPrice = res.data.data.price_total * 1;
            this.sslDiscount = res.data.data.price_promo_code_discount * 1 || 0;
            this.sslLevelNum = res.data.data.price_client_level_discount * 1 || 0;
            this.sslEventDiscount = res.data.data.price_event_promotion_discount * 1 || 0;
            // 配置费用明细
            this.sslPreview = res.data.data.preview || [];
          } catch (error) {
            this.$message.error(error.data.msg);
          } finally {
            this.sslLoadingPrice = false;
          }
        },
        // SSL 活动变更
        sslEventChange(eventObj) {
          if (this.sslEventData.id !== eventObj.id) {
            this.sslEventData.id = eventObj.id || "";
            this.sslPromo.event_promotion = this.sslEventData.id;
            this.calcSslPrice();
          }
        },
        // SSL 使用优惠码
        sslGetDiscount(data) {
          this.sslPromo.promo_code = data[1];
          this.calcSslPrice();
        },
        // SSL 移除优惠码
        sslRemoveDiscountCode() {
          this.sslPromo.promo_code = "";
          this.sslDiscount = 0;
          this.calcSslPrice();
        },
        // SSL 立即购买
        goBuySsl() {
          if (!this.sslSelectedProduct) return;
          let params = {
            id: this.product_id,
            config_options: {
              ssl_product_id: this.sslSelectedProduct.id,
              wildcard_count: this.sslWildcardCount,
              san_count: this.sslSanCount,
              years: this.sslYears,
            },
            qty: this.sslQty,
            customfield: this.sslPromo,
          };
          // 处理 max_domain === 0 的情况
          if (this.sslSelectedProduct?.max_domain === 0) {
            params.config_options.wildcard_count = 0;
            params.config_options.san_count = 0;
          }
          // 存储购买信息并跳转到结算页面
          sessionStorage.setItem('product_information', JSON.stringify(params));
          location.href = '/cart/settlement.htm';
        },
        // #endregion

        openFilter() {
          this.isShowFilrer = !this.isShowFilrer;
          this.selectFilterSuffix = [];
        },
        handelFilterSuffix(item) {
          const index = this.selectFilterSuffix.indexOf(item);
          if (index !== -1) {
            this.selectFilterSuffix.splice(index, 1);
          } else {
            this.selectFilterSuffix.push(item);
          }
        },
        calcEvent(eventList) { },
        getQuery(name) {
          const reg = new RegExp("(^|&)" + name + "=([^&]*)(&|$)", "i");
          const r = window.location.search.substr(1).match(reg);
          if (r != null) return decodeURI(r[2]);
          return null;
        },
        goLogin() {
          sessionStorage.redirectUrl = "/cart/goodsList.htm";
          location.href = "/login.htm";
        },
        // 选择文件
        selectFile() {
          document.getElementById("upFile").click();
          // 监听文件上传
          document.getElementById("upFile").addEventListener("change", (e) => {
            // 获取文件
            const file = e.target.files[0];
            // 判断文件类型
            if (file.type !== "text/plain") {
              this.$message.warning(lang.template_text137);
              return;
            }
            // 读取文件名
            this.fileName = file.name;
            // 读取文件
            const reader = new FileReader();
            // 判断txt文件编码格式
            reader.readAsText(file, "utf-8");
            reader.onload = (e) => {
              const txtString = e.target.result;
              // utf-8 的 中文编码 正则表达式
              const patrn = /[\u4E00-\u9FA5]/gi;
              // 检测当前文本是否含有中文（如果没有，则当乱码处理）
              // 两个格式的英文编码一样，所以纯英文文件也当成乱码再处理一次
              if (!patrn.exec(txtString)) {
                let reader_gb2312 = new FileReader();
                // 再拿一次纯文本，这一次拿到的文本一定不会乱码
                reader_gb2312.readAsText(file, "gb2312");
                reader_gb2312.onload = (e2) => {
                  this.fileContent = e2.target.result;
                };
              } else {
                this.fileContent = txtString;
              }
            };
          });
        },
        confirmUpload() {
          // 解析输入框中的换行 把换行替换成\n 传字符串
          let params = this.fileContent
            .replace(/[\r\n]/g, ",")
            .split(",")
            .filter((item) => {
              return item !== "";
            });
          const maxLimt = this.domainConfig.number_limit || 500;
          if (params.length > maxLimt) {
            // 截取前500个
            params = params.slice(0, maxLimt);
          }
          this.textarea2 = params.join("\n");
          this.cancelUpload();
        },
        cancelUpload() {
          document.getElementById("upFile").value = "";
          document
            .getElementById("upFile")
            .removeEventListener("change", () => { });
          this.fileName = "";
          this.fileContent = "";
          this.isShowUpload = false;
        },
        // 获取域名设置
        getDomainSet() {
          domainSetting().then((res) => {
            this.domainConfig = res.data.data;
            this.selectSuffix = res.data.data.default_search_domain || "";
            const suffixArr = this.suffixList.reduce((all, cur) => {
              all.push(cur.suffix);
              return all;
            }, []);
            if (
              suffixArr.length > 0 &&
              !suffixArr.includes(this.selectSuffix)
            ) {
              this.selectSuffix = this.suffixList[0].suffix;
            }
            // 官网跳转查询
            if (location.href.indexOf("suffix") !== -1) {
              this.selectSuffix = this.getQuery("suffix");
              this.handelDomainSearch();
            }
          });
        },
        // 是否已经加入购物车
        isAddCart(item) {
          const isHave = this.carList.find((cartItem) => {
            return cartItem.config_options.domain === item.name;
          });
          return Boolean(isHave);
        },
        // 价格计算
        priceCalc(item) {
          if (item.priceArr.length === 0) {
            return 0;
          }
          const price =
            item.priceArr.find((priceItem) => {
              return priceItem.buyyear === item.selectYear;
            }) || [];
          return price.buyprice;
        },
        goBuyDomain() {
          if (this.checkList.length === 0) {
            this.$message.warning(lang.template_text138);
            return;
          }
          if (!this.isLogin) {
            this.$message.warning(lang.template_text139);
            sessionStorage.redirectUrl = "/cart/goodsList.htm";
            this.goLogin();
            return;
          }
          sessionStorage.setItem(
            "buyDomainPosition",
            JSON.stringify(this.checkList)
          );
          if (this.host_id) {
            location.href = `/plugin/${getPluginId(
              "IdcsmartDomain"
            )}/buyDomain.htm?host_id=${this.host_id}`;
          } else {
            location.href = `/plugin/${getPluginId(
              "IdcsmartDomain"
            )}/buyDomain.htm`;
          }
        },
        // 批量查询域名
        batchSearchDomain() {
          if (!this.textarea2) {
            this.$message.warning(lang.template_text140);
            return;
          }
          // 解析输入框中的换行 把换行替换成\n 传字符串
          const params = this.textarea2
            .replace(/[\r\n]/g, ",")
            .split(",")
            .filter((item) => {
              return item !== "";
            })
            .join(",");
          const maxLimt = this.domainConfig.number_limit || 500;
          if (params.split(",").length - 1 >= maxLimt) {
            this.$message.warning(
              `${lang.template_text141}${maxLimt}${lang.template_text142}`
            );
            return;
          }
          this.batchLoading = true;
          domainBatch({ domains: params })
            .then((res) => {
              this.availList = res.data.data.avail.map((item) => {
                item.priceArr = [];
                item.showPrice = 0;
                item.priceLoading = true;
                return item;
              });
              // 查询可注册的域名价格
              this.availList.forEach((item) => {
                domainPrice({ name: item.name, host_id: this.host_id })
                  .then((res) => {
                    item.priceArr = res.data.data || [];
                    item.showPrice = res.data.data[0]?.buyprice || 0;
                  })
                  .finally(() => {
                    item.priceLoading = false;
                  });
              });
              this.unavailList = res.data.data.unavail;
              this.faillList = res.data.data.fail;
            })
            .catch((err) => { })
            .finally(() => {
              this.batchLoading = false;
            });
        },
        handleBatchChange(val) {
          let checkedCount = val.length;
          this.isBatchAllCheck = checkedCount === this.availList.length;
          this.isBatchIndeterminate =
            checkedCount > 0 && checkedCount < this.availList.length;
        },
        handleBatchCheckAllChange(val) {
          this.batchCheckGroup = val
            ? this.availList.map((item) => {
              return item.name;
            })
            : [];
          this.isBatchIndeterminate = false;
        },
        // 购物车列表
        getCarList() {
          this.isCarLoading = true;
          cartList().then((res) => {
            const arr = res.data.data.list
              .map((item, index) => {
                return {
                  ...item,
                  positions: index,
                  selectYear: item.config_options.year,
                  priceArr: [],
                  showPrice: 0,
                  priceLoading: true,
                };
              })
              .filter((item) => {
                return item.customfield.is_domain === 1;
              });
            // 拉取价格
            this.carList = arr;
            this.isCarLoading = false;
            this.carList.forEach((item) => {
              domainPrice({
                name: item.config_options.domain,
                host_id: this.host_id,
              })
                .then((res) => {
                  item.priceArr = res.data.data || [];
                  item.showPrice = res.data.data[0]?.buyprice || 0;
                })
                .catch((err) => { })
                .finally(() => {
                  item.priceLoading = false;
                });
            });
          });
        },
        handleCheckAllChange(val) {
          this.checkList = val
            ? this.carList.map((item) => {
              return item.positions;
            })
            : [];
          this.isIndeterminate = false;
        },
        handleCheckedCitiesChange(value) {
          let checkedCount = value.length;
          this.isAllCheck = checkedCount === this.carList.length;
          this.isIndeterminate =
            checkedCount > 0 && checkedCount < this.carList.length;
        },
        // 加入购物车
        addCart(item) {
          if (this.isAddCart(item)) {
            return;
          }
          this.isCarLoading = true;
          const params = {
            product_id: this.product_id,
            config_options: {
              domain: item.name,
              year: 1,
            },
            qty: 1,
            customfield: {
              is_domain: 1, // 是否域名商品
            },
          };
          addToCart(params)
            .then((res) => {
              if (res.data.status === 200) {
                this.getCarList();
              }
            })
            .catch((err) => {
              this.$message.error(err.data.msg);
            })
            .finally(() => {
              this.isCarLoading = false;
            });
        },
        // 批量加入购物车
        addAllCart() {
          // 判断是否有选中的域名
          if (this.batchCheckGroup.length === 0) {
            this.$message.warning(lang.template_text138);
            return;
          }
          if (this.addAllLoading) {
            return;
          }
          this.addAllLoading = true;
          // 筛选出选中的域名
          const arr = this.availList.filter((item) => {
            return this.batchCheckGroup.includes(item.name);
          });
          // 循环调用加入购物车接口
          const productsArr = [];
          arr.forEach((item) => {
            const params = {
              product_id: this.product_id,
              config_options: {
                domain: item.name,
                year: 1,
              },
              qty: 1,
              customfield: {
                is_domain: 1, // 是否域名商品
              },
            };
            productsArr.push(params);
          });
          addToCart({ products: productsArr })
            .then((res) => {
              if (res.data.status === 200) {
                this.getCarList();
              }
            })
            .catch((err) => {
              this.$message.error(err.data.msg);
            })
            .finally(() => {
              this.addAllLoading = false;
            });
        },

        // 修改购物车
        changeCart(val, item) {
          const params = {
            position: item.positions,
            product_id: item.product_id,
            qty: 1,
            config_options: {
              domain: item.config_options.domain,
              year: val,
            },
            customfield: {
              is_domain: 1, // 是否域名商品
            },
          };
          updateCart(params)
            .then((res) => {
              if (res.data.status === 200) {
                // this.getCarList()
              }
            })
            .catch((err) => {
              this.$message.error(err.data.msg);
            });
        },

        // 删除购物车
        async deleteCart(item) {
          this.isCarLoading = true;
          const params = {
            position: item.positions,
          };
          const res = await deleteCart(params);
          if (res.data.status === 200) {
            this.isCarLoading = false;
            this.getCarList();
          }
        },
        // 批量删除购物车
        async deleteClearCart() {
          if (this.carList.length === 0) {
            return;
          }
          this.isCarLoading = true;
          const params = {
            positions: this.carList.map((item) => {
              return item.positions;
            }),
          };
          const res = await deleteCartBatch(params);
          if (res.data.status === 200) {
            this.isCarLoading = false;
            this.getCarList();
          }
        },
        // 获取后缀
        async getSuffix() {
          // DA购买域名需要传入产品ID筛选对于的后缀
          try {
            const res = await domainSuffix(this.host_id);
            this.suffixList = res.data.data || [];
            this.getDomainSet();
          } catch (error) {
            this.getDomainSet();
          }
        },
        // 选择后缀
        handelSelectSuffix(item) {
          this.selectSuffix = item;
        },
        // 域名截断 return domain suffix baidu.com => baidu .com
        getDomainSuffix(str) {
          const domainStr = str.trim();
          const domainRegex = /^[^.]+(\.[^.]+)+$/;
          const domainData = {
            domain: domainStr,
            suffix: "",
          };
          if (domainRegex.test(domainStr)) {
            const parts = domainStr.split(".");
            domainData.domain = parts[0];
            domainData.suffix =
              parts.length >= 2 ? "." + parts.slice(1).join(".") : "";
          }
          return domainData;
        },
        handelDomainSearch() {
          // 去除前后空格
          this.domainInput = this.domainInput.trim();
          if (!this.domainInput) {
            this.$message.warning(lang.template_text140);
            return;
          }
          const suffix = this.getDomainSuffix(this.domainInput).suffix;
          if (
            suffix &&
            this.suffixList.find((item) => item.suffix === suffix)
          ) {
            this.selectSuffix = suffix;
          }
          this.isShowSuffixBox = false;
          this.isSearching = true;
          this.domainList = [];
          this.domainInput = this.getDomainSuffix(this.domainInput).domain;
          domainSearch({
            domain: this.domainInput,
            suffix: this.selectSuffix,
            host_id: this.host_id,
          })
            .then((res) => {
              if (res.data.status === 200) {
                const list = res.data.data;
                this.domainList = list.map((item) => {
                  item.priceArr = [];
                  item.showPrice = 0;
                  item.priceLoading = true;

                  return item;
                });
                this.isSearching = false;
                this.domainList.forEach((item) => {
                  if (item.avail === 1) {
                    domainPrice({ name: item.name, host_id: this.host_id })
                      .then((res) => {
                        item.priceArr = res.data.data || [];
                        item.showPrice = res.data.data[0]?.buyprice || 0;
                      })
                      .finally(() => {
                        item.priceLoading = false;
                      });
                  }
                });
                // 判断当前选中的域名后缀是否支持中文
                const isChinese =
                  this.suffixList.find((item) => {
                    return item.suffix === this.selectSuffix;
                  }).allow_zh === 0;
                // 判断输入的是否是中文
                const chineseReg = /[\u4e00-\u9fa5]/g;
                if (isChinese && chineseReg.test(this.domainInput)) {
                  this.domainList.unshift({
                    // 添加一条不支持中文的提示
                    name: this.domainInput + this.selectSuffix,
                    avail: -2,
                    description: lang.template_text143,
                  });
                }
              }
            })
            .catch((err) => {
              this.isSearching = false;
            });
        },
        // 获取域名价格
        getDomainPrice() { },
        goWhois(item) {
          window.open(
            `/plugin/${getPluginId("IdcsmartDomain")}/whois.htm?domain=${item.name
            }`
          );
        },
        getRule(arr) {
          let isHave = this.showFun(arr, "CartController::index");
          if (isHave) {
            this.isShowView = true;
          }
          if (!this.isShowView) {
            // 没有权限
            location.href = "/noPermissions.htm";
          }
        },
        showFun(arr, str) {
          if (typeof arr == "string") {
            return true;
          } else {
            let isShow = "";
            isShow = arr.find((item) => {
              let isHave = item.includes(str);
              if (isHave) {
                return isHave;
              }
            });
            return isShow;
          }
        },
        // 获取一级分类
        getProductGroup_first() {
          productGroupFirst().then((res) => {
            this.first_group_list = res.data.data.list;
          });
        },
        // 重置商品列表状态并作废旧请求
        resetGoodsListState() {
          this.goodsListRequestId++;
          this.goodsList = [];
          this.goodSLoading = true;
          this.scrollDisabled = false;
        },
        // 重置二级分组状态并作废旧请求
        resetSecondGroupState() {
          this.secondGroupRequestId++;
          this.second_group_list = [];
          this.select_second_obj = {
            id: "",
            type: "",
            description: "",
          };
          this.secondLoading = true;
        },
        // 搜索商品
        searchGoods() {
          this.searchLoading = true;
          this.goodsParmas.id = "";
          this.goodsParmas.page = 1;
          this.resetGoodsListState();
          this.getProductGoodList();
        },
        // 获取二级分类
        getProductGroup_second(id) {
          const requestId = ++this.secondGroupRequestId;
          productGroupSecond(id).then((res) => {
            if (
              requestId !== this.secondGroupRequestId ||
              id !== this.select_first_obj.id
            ) {
              return;
            }
            this.secondLoading = false;
            this.second_group_list = res.data.data.list;
            if (res.data.data.list[0]) {
              this.select_second_obj.id = res.data.data.list[0].id;
              this.select_second_obj.type = res.data.data.list[0].type;
              this.select_second_obj.description =
                res.data.data.list[0]?.description;
              this.goodsParmas.id = this.select_second_obj.id;
              if (this.isDomain) {
                this.getSuffix();
              }
              if (this.isSsl) {
                this.getSslBrands();
              }
              this.getProductGoodList();
            } else {
              this.resetGoodsListState();
              this.goodSLoading = false;
            }
          });
        },
        // 获取商品列表
        getProductGoodList() {

          this.goodSLoading = true;
          const requestId = ++this.goodsListRequestId;
          const goodsParmas = { ...this.goodsParmas };
          productGoods(goodsParmas).then((res) => {
            if (requestId !== this.goodsListRequestId) {
              return;
            }
            if (
             (this.select_second_obj.type === "domain" || this.select_second_obj.type === "ssl") &&
              res.data.data.list[0]
            ) {
              this.product_id = res.data.data.list[0].id;
            }
            this.searchLoading = false;
            const list = res.data.data.list.map((item) => {
              item.activeList = [];
              return item;
            });
            if (this.isShowFull) {
              list.forEach((item) => {
                eventPromotion({ id: item.id }).then((res) => {
                  item.activeList = res.data.list;
                });
              });
            }
            this.goodsList = this.goodsList.concat(list);
            this.goodSLoading = false;
            this.scrollDisabled =
              res.data.data.list.length < goodsParmas.limit;
            this.$nextTick(() => {
              // 判断当前列表是否达到滚动加载的条件
              this.needScroll();
            });
          });
        },
        needScroll() {
          const scrollTop =
            document.documentElement.scrollTop || document.body.scrollTop;
          const clientHeight = document.documentElement.clientHeight;
          const scrollHeight = document.documentElement.scrollHeight;
          if (
            scrollTop + clientHeight >= scrollHeight &&
            !this.goodSLoading &&
            !this.scrollDisabled
          ) {
            this.goodsParmas.page++;
            this.getProductGoodList();
          }
        },
        // 初始化
        async initData() {
          // 获取一级分类
          await productGroupFirst().then((res) => {
            this.first_group_list = res.data.data.list;
          });
          if (this.first_group_list[0]) {
            this.select_first_obj.id =
              this.fpg_id || this.first_group_list[0].id;
            this.secondLoading = true;
            // 获取二级分类
            await productGroupSecond(this.select_first_obj.id).then((ress) => {
              this.second_group_list = ress.data.data.list;
            });
            if (this.second_group_list[0]) {
              this.select_second_obj.id =
                this.spg_id || this.second_group_list[0].id;
              const selectItem = this.second_group_list.find(
                (item) => item.id === this.select_second_obj.id
              );
              this.select_second_obj.type = selectItem?.type;
              this.select_second_obj.description = selectItem?.description;
              this.goodsParmas.page = 1;
              this.goodsParmas.id = this.spg_id || this.second_group_list[0].id;
              this.secondLoading = false;
              if (this.isDomain) {
                this.getSuffix();
              }
              if (this.isSsl) {
                this.getSslBrands();
              }
              this.getProductGoodList();
            } else {
              this.resetGoodsListState();
              this.goodSLoading = false;
            }
          } else {
            this.resetGoodsListState();
            this.goodSLoading = false;
          }
        },
        // 点击一级分类
        selectFirstType(val) {
          this.select_first_obj.id = val;
          this.resetSecondGroupState();
          this.resetGoodsListState();
          this.goodsParmas.page = 1;
          this.getProductGroup_second(val);
        },
        // 点击二级分类
        selectSecondType(val) {
          this.select_second_obj.id = val;
          const clickItem = this.second_group_list.find((item) => {
            return item.id === val;
          });
          this.select_second_obj.type = clickItem?.type;
          this.select_second_obj.description = clickItem?.description;
          this.resetGoodsListState();
          this.goodsParmas.page = 1;
          this.goodsParmas.id = val;
          if (this.isDomain) {
            this.getSuffix();
          }
          if (this.isSsl) {
            this.getSslBrands();
          }
          this.getProductGoodList();
        },
        // 获取通用配置
        getCommonData() {
          getCommon().then((res) => {
            this.commonData = res.data.data;
            localStorage.setItem(
              "common_set_before",
              JSON.stringify(res.data.data)
            );
            document.title =
              this.commonData.website_name + "-" + lang.common_cloud_text301;
          });
        },
        // 点击购买
        goOrder(item) {
          if (
            Boolean(
              (JSON.parse(localStorage.getItem("common_set_before")) || {})
                .custom_fields?.before_settle === 1
            )
          ) {
            window.open("/account.htm");
            return;
          }
          // 新窗口打开
          window.open(`goods.htm?id=${item.id}`);
        },
        // 滚动计算
        scrollBottom() {
          if (!this.isNormal) {
            return;
          }
          const scrollTop =
            document.documentElement.scrollTop || document.body.scrollTop;
          const clientHeight = document.documentElement.clientHeight;
          const scrollHeight = document.documentElement.scrollHeight;
          if (
            scrollTop + clientHeight >= scrollHeight &&
            !this.goodSLoading &&
            !this.scrollDisabled
          ) {
            this.goodsParmas.page++;
            this.getProductGoodList();
          }
        },
      },
      watch: {
        "select_first_obj.id": function (val) {
          // 更改url 中fpg_id 和 spg_id 参数
          const url = window.location.href;
          // 拿到当前url中的参数
          const params = new URLSearchParams(url.split("?")[1]);
          // 改变参数
          params.set("fpg_id", val);
          // 重新组装url
          const newUrl = `${url.split("?")[0]}?${params.toString()}`;
          // 替换当前url
          window.history.replaceState({}, "", newUrl);
        },
        "select_second_obj.id": function (val) {
          // 更改url 中fpg_id 和 spg_id 参数
          const url = window.location.href;
          // 拿到当前url中的参数
          const params = new URLSearchParams(url.split("?")[1]);
          // 改变参数
          params.set("spg_id", val);
          // 重新组装url
          const newUrl = `${url.split("?")[0]}?${params.toString()}`;
          // 替换当前url
          window.history.replaceState({}, "", newUrl);
        },
      },
    }).$mount(template);
    typeof old_onload == "function" && old_onload();
  };
})(window);
