<?php
namespace app\common\model;

use think\db\Query;
use think\facade\Cache;
use think\Model;

/**
 * @title 模板控制器-导航模型
 * @desc 模板控制器-导航模型
 * @use app\common\model\WebNavModel
 */
class WebNavModel extends Model
{
    protected $name = 'web_nav';

    // 设置字段信息
    protected $schema = [
        'id'      		=> 'int',
        'theme'         => 'string',
        'language'      => 'string',
        'parent_id'     => 'int',
        'name'     	    => 'string',
        'description'   => 'string',
        'file_address'  => 'string',
        'icon'          => 'string',
        'show'          => 'int',
        'blank'         => 'int',
        'order'         => 'int',
        'create_time'   => 'int',
        'update_time'   => 'int',
    ];

    /**
     * 时间 2024-04-02
     * @title 导航列表
     * @desc 导航列表
     * @author theworld
     * @version v1
     * @param string param.theme - 主题标识,不传递时默认为当前系统设置的主题
     * @param string param.language - 语言zh-cn,en-us
     * @return array list -  一级导航
     * @return int list[].id - 一级导航ID
     * @return string list[].name - 名称
     * @return string list[].file_address - 文件地址
     * @return int list[].show - 是否展示
     * @return int list[].blank - 是否打开新窗口
     * @return array list[].children - 二级导航
     * @return int list[].children[].id - 二级导航ID
     * @return int list[].children[].parent_id - 父导航ID
     * @return string list[].children[].name - 名称
     * @return string list[].children[].description - 描述
     * @return string list[].children[].file_address - 文件地址
     * @return string list[].children[].icon - 图标
     * @return int list[].children[].show - 是否展示
     * @return int list[].children[].blank - 是否打开新窗口
     */
    public function navList($param)
    {
        $theme = $param['theme'] ?? configuration('web_theme');

        $list = $this->field('id,parent_id,name,description,file_address,icon,show,blank')
            ->where('theme', $theme)
            ->where('language', $param['language'])
            ->order('order', 'asc')
            ->select()
            ->toArray();

        $first = [];
        foreach ($list as $key => $value) {
            if(empty($value['parent_id'])){
                $first[$value['id']] = ['id' => $value['id'], 'name' => $value['name'], 'file_address' => $value['file_address'], 'show' => $value['show'], 'blank' => $value['blank'], 'children' => []];
            }
        }
        foreach ($list as $key => $value) {
            if(!empty($value['parent_id']) && isset($first[$value['parent_id']])){
                $first[$value['parent_id']]['children'][] = $value;
            }
        }

        return ['list' => array_values($first)];
    }

    /**
     * 时间 2024-04-02
     * @title 创建导航
     * @desc 创建导航
     * @author theworld
     * @version v1
     * @param string param.theme - 主题标识,不传递时默认为当前系统设置的主题
     * @param string param.language - 语言zh-cn,en-us
     * @param int param.parent_id - 父导航ID
     * @param string param.name - 名称 required
     * @param string param.description - 描述
     * @param string param.file_address - 文件地址
     * @param string param.icon - 导航图标
     * @param int param.show - 是否展示0否1是 required
     * @param int param.blank - 是否打开新窗口 required
     * @return int status - 状态码,200成功,400失败
     * @return string msg - 提示信息
     */
    public function createNav($param)
    {
        $theme = $param['theme'] ?? configuration('web_theme');

        $param['parent_id'] = $param['parent_id'] ?? 0;
        if(!empty($param['parent_id'])){
            $parent = $this->where('id', $param['parent_id'])->find();
            if(empty($parent) || $parent['parent_id']>0){
                return ['status'=>400, 'msg'=>lang('first_web_nav_not_exist')];
            }
        }else{
            $param['description'] = '';
            $param['icon'] = '';
        }
        

        $this->startTrans();
        try {
            if(isset($param['parent_id']) && $param['parent_id']>0){
                $order = $this->where('parent_id', $param['parent_id'])->max('order');
            }else{
                $order = $this->where('parent_id', 0)->max('order');
            }
            
            $nav = $this->create([
                'theme' => $theme,
                'language' => $param['language'],
                'parent_id' => $param['parent_id'],
                'name' => $param['name'],
                'description' => $param['description'] ?? '',
                'file_address' => $param['file_address'] ?? '',
                'icon' => $param['icon'] ?? '',
                'show' => $param['show'],
                'blank' => $param['blank'],
                'order' => $order+1,
                'create_time' => time()
            ]);

            # 记录日志
            active_log(lang('log_add_web_nav', ['{admin}'=> 'admin#'.get_admin_id().'#'.request()->admin_name.'#', '{name}' => $param['name']]), 'web_nav', $nav->id);

            $this->commit();
        } catch (\Exception $e) {
            // 回滚事务
            $this->rollback();
            return ['status' => 400, 'msg' => lang('create_fail')];
        }
        return ['status' => 200, 'msg' => lang('create_success')];
    }

    /**
     * 时间 2024-04-02
     * @title 编辑导航
     * @desc 编辑导航
     * @author theworld
     * @version v1
     * @param int param.id - 导航ID required
     * @param int param.parent_id - 父导航ID
     * @param string param.name - 名称 required
     * @param string param.description - 描述
     * @param string param.file_address - 文件地址
     * @param string param.icon - 导航图标
     * @param int param.show - 是否展示0否1是 required
     * @param int param.blank - 是否打开新窗口 required
     * @return int status - 状态码,200成功,400失败
     * @return string msg - 提示信息
     */
    public function updateNav($param)
    {
        // 验证导航ID
        $nav = $this->find($param['id']);
        if(empty($nav)){
            return ['status'=>400, 'msg'=>lang('web_nav_not_exist')];
        }

        $param['parent_id'] = $param['parent_id'] ?? 0;
        if(!empty($param['parent_id'])){
            $parent = $this->where('id', $param['parent_id'])->find();
            if(empty($parent) || $parent['parent_id']>0){
                return ['status'=>400, 'msg'=>lang('first_web_nav_not_exist')];
            }
        }else{
            $param['description'] = '';
            $param['icon'] = '';
        }

        if(in_array($param['id'], [1])){
            $param['parent_id'] = 0;
            $param['name'] = $nav['name'];
            $param['description'] = '';
            $param['icon'] = '';
            $param['show'] = 1;
        }
        if(in_array($param['id'], [2])){
            $param['parent_id'] = 0;
            $param['description'] = '';
            $param['icon'] = '';
        }

        $this->startTrans();
        try {
            $this->update([
                'parent_id' => $param['parent_id'],
                'name' => $param['name'],
                'description' => $param['description'] ?? '',
                'file_address' => $param['file_address'] ?? '',
                'icon' => $param['icon'] ?? '',
                'show' => $param['show'],
                'blank' => $param['blank'],
                'update_time' => time()
            ], ['id' => $param['id']]);

            $description = [];

            $desc = [
                'parent_id'     => lang('web_nav_parent_id'),
                'name'          => lang('web_nav_name'),
                'description'   => lang('web_nav_description'),
                'file_address'  => lang('web_nav_file_address'),
                'icon'          => lang('web_nav_icon'),
                'show'          => lang('web_nav_show'),
                'blank'         => lang('web_nav_blank'),
            ];

            if(!empty($param['parent_id'])){
                $param['parent_id'] = $parent['name'];
            }else{
                $param['parent_id'] = lang('none');
            }
            if(!empty($nav['parent_id'])){
                $old = $this->where('id', $nav['parent_id'])->find();
                $nav['parent_id'] = $old['name'];
            }else{
                $nav['parent_id'] = lang('none');
            }

            $param['show'] = lang('whether_'.$param['show']);
            $nav['show'] = lang('whether_'.$nav['show']);

            $param['blank'] = lang('whether_'.$param['blank']);
            $nav['blank'] = lang('whether_'.$nav['blank']);

            foreach($desc as $k=>$v){
                if(isset($param[$k]) && $nav[$k] != $param[$k]){
                    $old = $nav[$k];
                    $new = $param[$k];

                    $description[] = lang('log_admin_update_description', [
                        '{field}'   => $v,
                        '{old}'     => $old,
                        '{new}'     => $new,
                    ]);
                }
            }

            if(!empty($description)){
                $description = lang('log_update_web_nav', [
                    '{admin}' => 'admin#'.get_admin_id().'#'.request()->admin_name.'#',
                    '{name}'   => $nav['name'],
                    '{detail}' => implode(',', $description),
                ]);
                active_log($description, 'web_nav', $nav->id);
            }

            $this->commit();
        } catch (\Exception $e) {
            // 回滚事务
            $this->rollback();
            return ['status' => 400, 'msg' => lang('update_fail')];
        }
        return ['status' => 200, 'msg' => lang('update_success')];
    }

    /**
     * 时间 2024-04-02
     * @title 删除导航
     * @desc 删除导航
     * @author theworld
     * @version v1
     * @param int id - 导航ID required
     * @return int status - 状态码,200成功,400失败
     * @return string msg - 提示信息
     */
    public function deleteNav($id)
    {
        if(in_array($id, [1,2,3,4,5,6,7,8,9,10])){
            return ['status'=>400, 'msg'=>lang('default_web_nav_cannot_delete')];
        }

        // 验证导航ID
        $nav = $this->find($id);
        if(empty($nav)){
            return ['status'=>400, 'msg'=>lang('web_nav_not_exist')];
        }

        if($nav['parent_id']==0){
            $count = $this->where('parent_id', $id)->count();
            if($count>0){
                return ['status'=>400, 'msg'=>lang('second_web_nav_in_nav')];
            }
        }

        $this->startTrans();
        try {
            # 记录日志
            active_log(lang('log_delete_web_nav', ['{admin}'=> 'admin#'.get_admin_id().'#'.request()->admin_name.'#', '{name}' => $nav['name']]), 'web_nav', $nav->id);
            
            $this->destroy($id);
            $this->commit();
        } catch (\Exception $e) {
            // 回滚事务
            $this->rollback();
            return ['status' => 400, 'msg' => lang('delete_fail')];
        }
        return ['status' => 200, 'msg' => lang('delete_success')];
    }

    /**
     * 时间 2024-04-02
     * @title 导航显示
     * @desc 导航显示
     * @author theworld
     * @version v1
     * @param int param.id - 导航ID required
     * @param int param.show - 是否展示0否1是 required
     * @return int status - 状态码,200成功,400失败
     * @return string msg - 提示信息
     */
    public function navShow($param)
    {
        if(in_array($param['id'], [1])){
            return ['status'=>400, 'msg'=>lang('index_web_nav_cannot_hide')];
        }

        // 验证导航ID
        $nav = $this->find($param['id']);
        if(empty($nav)){
            return ['status'=>400, 'msg'=>lang('web_nav_not_exist')];
        }

        $this->startTrans();
        try {
            $this->update([
                'show' => $param['show'],
                'update_time' => time()
            ], ['id' => $param['id']]);

            # 记录日志
            if($param['show']==1){
                active_log(lang('log_show_web_nav', ['{admin}'=> 'admin#'.get_admin_id().'#'.request()->admin_name.'#', '{name}' => $nav['name']]), 'web_nav', $nav->id);
            }else{
                active_log(lang('log_hide_web_nav', ['{admin}'=> 'admin#'.get_admin_id().'#'.request()->admin_name.'#', '{name}' => $nav['name']]), 'web_nav', $nav->id);
            }

            $this->commit();
        } catch (\Exception $e) {
            // 回滚事务
            $this->rollback();
            return ['status' => 400, 'msg' => lang('update_fail')];
        }
        return ['status' => 200, 'msg' => lang('update_success')];
    }

    /**
     * 时间 2024-04-02
     * @title 导航打开新窗口开关
     * @desc 导航打开新窗口开关
     * @author theworld
     * @version v1
     * @param int param.id - 导航ID required
     * @param int param.blank - 是否打开新窗口0否1是 required
     * @return int status - 状态码,200成功,400失败
     * @return string msg - 提示信息
     */
    public function navBlank($param)
    {
        // 验证导航ID
        $nav = $this->find($param['id']);
        if(empty($nav)){
            return ['status'=>400, 'msg'=>lang('web_nav_not_exist')];
        }

        $this->startTrans();
        try {
            $this->update([
                'blank' => $param['blank'],
                'update_time' => time()
            ], ['id' => $param['id']]);

            $description = [];

            $desc = [
                'blank'         => lang('web_nav_blank'),
            ];

            $param['blank'] = lang('whether_'.$param['blank']);
            $nav['blank'] = lang('whether_'.$nav['blank']);

            foreach($desc as $k=>$v){
                if(isset($param[$k]) && $nav[$k] != $param[$k]){
                    $old = $nav[$k];
                    $new = $param[$k];

                    $description[] = lang('log_admin_update_description', [
                        '{field}'   => $v,
                        '{old}'     => $old,
                        '{new}'     => $new,
                    ]);
                }
            }

            if(!empty($description)){
                $description = lang('log_update_web_nav', [
                    '{admin}' => 'admin#'.get_admin_id().'#'.request()->admin_name.'#',
                    '{name}'   => $nav['name'],
                    '{detail}' => implode(',', $description),
                ]);
                active_log($description, 'web_nav', $nav->id);
            }

            $this->commit();
        } catch (\Exception $e) {
            // 回滚事务
            $this->rollback();
            return ['status' => 400, 'msg' => lang('update_fail')];
        }
        return ['status' => 200, 'msg' => lang('update_success')];
    }

    /**
     * 时间 2024-04-02
     * @title 一级导航排序
     * @desc 一级导航排序
     * @author theworld
     * @version v1
     * @param string param.theme - 主题标识,不传递时默认为当前系统设置的主题
     * @param array param.id - 一级导航ID required
     * @return int status - 状态码,200成功,400失败
     * @return string msg - 提示信息
     */
    public function firstNavOrder($param)
    {
        $theme = $param['theme'] ?? configuration('web_theme');

        $id = $param['id'] ?? [];
        if(empty($id)){
            return ['status'=>400, 'msg'=>lang('param_error')];
        }

        $nav = $this->where('parent_id', 0)->where('theme', $theme)->where('language', $param['language'])->column('id');
        if(count($id)!=count($nav) || count($id)!=count(array_intersect($nav, $id))){
            return ['status'=>400, 'msg'=>lang('first_web_nav_not_exist')];
        }

        if($theme=='default'){
            if($id[0]!=1){
                return ['status'=>400, 'msg'=>lang('index_web_nav_cannot_order')];
            }
        }
        

        $this->startTrans();
        try {
            foreach ($id as $key => $value) {
                $this->update([
                    'order' => $key,
                    'update_time' => time()
                ], ['id' => $value]);
            }

            # 记录日志
            active_log(lang('log_order_web_nav', ['{admin}'=> 'admin#'.get_admin_id().'#'.request()->admin_name.'#']));

            $this->commit();
        } catch (\Exception $e) {
            // 回滚事务
            $this->rollback();
            return ['status' => 400, 'msg' => lang('move_fail')];
        }
        return ['status' => 200, 'msg' => lang('move_success')];

    }

    /**
     * 时间 2024-04-02
     * @title 二级导航排序
     * @desc 二级导航排序
     * @author theworld
     * @version v1
     * @param int param.parent_id - 父导航ID required
     * @param array param.id - 二级导航ID required
     * @return int status - 状态码,200成功,400失败
     * @return string msg - 提示信息
     */
    public function secondNavOrder($param)
    {
        $parent = $this->where('id', $param['parent_id'])->find();
        if(empty($parent) || $parent['parent_id']>0){
            return ['status'=>400, 'msg'=>lang('first_web_nav_not_exist')];
        }

        $id = $param['id'] ?? [];
        $nav = $this->where('parent_id', $param['parent_id'])->column('id');
        if(count($id)!=count($nav) || count($id)!=count(array_intersect($nav, $id))){
            return ['status'=>400, 'msg'=>lang('second_web_nav_not_exist')];
        }

        $this->startTrans();
        try {
            foreach ($id as $key => $value) {
                $this->update([
                    'order' => $key,
                    'update_time' => time()
                ], ['id' => $value]);
            }

            # 记录日志
            active_log(lang('log_order_web_nav', ['{admin}'=> 'admin#'.get_admin_id().'#'.request()->admin_name.'#']));

            $this->commit();
        } catch (\Exception $e) {
            // 回滚事务
            $this->rollback();
            return ['status' => 400, 'msg' => lang('move_fail')];
        }
        return ['status' => 200, 'msg' => lang('move_success')];

    }

    /**
     * 时间 2024-04-02
     * @title 网站头部导航数据
     * @desc 网站头部导航数据
     * @author theworld
     * @version v1
     * @return array list -  一级导航
     * @return int list[].id - 一级导航ID
     * @return string list[].name - 名称
     * @return string list[].file_address - 文件地址
     * @return int list[].blank - 是否打开新窗口0否1是
     * @return array list[].children - 二级导航
     * @return int list[].children[].id - 二级导航ID
     * @return int list[].children[].parent_id - 父导航ID
     * @return string list[].children[].name - 名称
     * @return string list[].children[].description - 描述
     * @return string list[].children[].file_address - 文件地址
     * @return string list[].children[].icon - 图标
     * @return int list[].children[].blank - 是否打开新窗口0否1是
     */
    public function webHeaderNav($language='zh-cn')
    {
        $theme = configuration('web_theme');

        $list = $this->field('id,parent_id,name,description,file_address,icon,blank')
            ->where('show', 1)
            ->where('theme', $theme)
            ->where('language', $language)
            ->order('order', 'asc')
            ->select()
            ->toArray();

        $first = [];
        foreach ($list as $key => $value) {
            if(!empty($value['file_address'])){
                if(stripos($value['file_address'], 'https://')===false && stripos($value['file_address'], 'http://')===false){
                    $value['file_address'] = '/'. ltrim($value['file_address'], '/');
                }
                $list[$key]['file_address'] = $value['file_address'];
            }
            
            if(empty($value['parent_id'])){
                $first[$value['id']] = ['id' => $value['id'], 'name' => $value['name'], 'description' => $value['description'], 'file_address' => $value['file_address'], 'blank' => $value['blank'], 'children' => []];
            }
        }
        foreach ($list as $key => $value) {
            if(!empty($value['parent_id']) && isset($first[$value['parent_id']])){
                $first[$value['parent_id']]['children'][] = $value;
            }
        }

        $defaultPage = [];
        foreach ($list as $key => $value) {
            if(in_array($value['id'], [1,3,4,5,6,7,8,9,10])){
                $defaultPage[] = ['id' => $value['id'], 'file_address' => $value['file_address']];
            }
        }


        return ['list' => array_values($first), 'default_page' => $defaultPage];
    }

    /**
     * 首次启用 huatai 主题时，写入主题自带的顶部导航
     * 写入后可在后台「模板控制器 → 顶部导航栏」里编辑/排序/隐藏
     * @param string theme 主题标识
     * @param string language 语言
     * @return bool 是否写入
     */
    public function seedHuataiDefaults($theme = 'huatai', $language = 'zh-cn')
    {
        $exists = $this->where('theme', $theme)->where('language', $language)->count();
        if ($exists > 0) {
            return false;
        }

        $time = time();
        $tree = [
            ['name' => '最新活动', 'file_address' => '/activities.html', 'description' => '精选平台活动与优惠资源，帮助企业更低成本完成上云部署。', 'children' => [
                ['name' => '最新活动', 'file_address' => '/activities.html', 'description' => '精选云资源限时活动，降低业务上云和扩容成本。'],
                ['name' => '拼团秒杀', 'file_address' => '', 'description' => '限时拼团优惠，快速采购高性价比云资源。'],
                ['name' => '活动公告', 'file_address' => '/news.html', 'description' => '平台活动、服务变化和重要通知统一汇总。'],
                ['name' => '优惠专区', 'file_address' => '/activities.html', 'description' => '面向新老用户的云服务器、物理服务器优惠方案。'],
            ]],
            ['name' => '产品与服务', 'file_address' => '/products.html', 'description' => '覆盖云服务器、物理服务器、安全和运维支持的一站式产品能力。', 'children' => [
                ['name' => '云服务器', 'file_address' => '/products.html', 'description' => '弹性计算资源，适合网站、应用和轻量业务快速部署。'],
                ['name' => '国内服务器', 'file_address' => '/products.html', 'description' => '覆盖国内优质节点，提供稳定低延迟访问体验。'],
                ['name' => '海外云服务器', 'file_address' => '/products.html', 'description' => '面向跨境业务、海外节点和国际访问场景。'],
                ['name' => '物理服务器', 'file_address' => '/products.html', 'description' => '独享硬件性能，适合高负载、强隔离和长期稳定运行。'],
                ['name' => 'SCDN 加速', 'file_address' => '/products.html', 'description' => '查看 SCDN 内容分发套餐，管理加速域名与流量用量。'],
                ['name' => '安全防护', 'file_address' => '/support.html', 'description' => '结合网络防护和运维响应，降低业务暴露风险。'],
            ]],
            ['name' => 'SCDN 加速', 'file_address' => '/products.html', 'description' => '内容分发加速能力，适合静态资源与下载场景。'],
            ['name' => '解决方案', 'file_address' => '/solutions.html', 'description' => '特殊需求定制，适配千万行业应用场景。', 'children' => [
                ['name' => '企业官网上云', 'file_address' => '/solutions.html', 'description' => '提供稳定、清晰的网站部署方案，支撑官网长期在线。'],
                ['name' => '跨境业务部署', 'file_address' => '/solutions.html', 'description' => '围绕海外节点和网络链路，优化跨境访问体验。'],
                ['name' => '高可用业务架构', 'file_address' => '/solutions.html', 'description' => '通过资源组合与运维保障，提升核心业务连续性。'],
                ['name' => '游戏业务方案', 'file_address' => '/solutions.html', 'description' => '面向高并发和低延迟场景，保障玩家访问体验。'],
                ['name' => '安全解决方案', 'file_address' => '/solutions.html', 'description' => '保护业务数据和访问链路，减少安全事件影响。'],
                ['name' => '出海解决方案', 'file_address' => '/solutions.html', 'description' => '为企业出海业务提供节点、线路和资源组合建议。'],
            ]],
            ['name' => '生态合作', 'file_address' => '/ecosystem.html', 'description' => '与合作伙伴共同拓展云服务生态。', 'children' => [
                ['name' => '合作伙伴', 'file_address' => '/ecosystem.html', 'description' => '与服务商、渠道和技术伙伴共同拓展云服务生态。'],
                ['name' => '推介合作', 'file_address' => '/ecosystem.html', 'description' => '分享产品与服务资源，获得持续推广收益。'],
                ['name' => '代理推广', 'file_address' => '/ecosystem.html', 'description' => '为团队和客户提供可落地的云产品合作模式。'],
            ]],
            ['name' => '应用市场', 'file_address' => '/market.html', 'description' => '汇总常用业务应用和云上部署配套能力。', 'children' => [
                ['name' => '应用市场', 'file_address' => '/market.html', 'description' => '汇总常用业务应用和云上部署配套能力。'],
                ['name' => '常用应用', 'file_address' => '/market.html', 'description' => '覆盖建站、运维、安全等日常业务场景。'],
                ['name' => '部署工具', 'file_address' => '/download.html', 'description' => '提供常用客户端、辅助工具和安装资源下载。'],
            ]],
            ['name' => '支持与服务', 'file_address' => '/support.html', 'description' => '文档、下载、工单与联系入口。', 'children' => [
                ['name' => '帮助文档', 'file_address' => '/document.html', 'description' => '查询产品使用、配置部署和常见问题处理方式。'],
                ['name' => '下载中心', 'file_address' => '/download.html', 'description' => '获取工具、客户端和业务所需支持文件。'],
                ['name' => '提交工单', 'file_address' => '/home.htm', 'description' => '遇到业务问题时快速提交需求并跟进处理进度。'],
                ['name' => '联系我们', 'file_address' => '/contact.html', 'description' => '获取售前咨询、售后支持和服务联系入口。'],
            ]],
            ['name' => '了解华太云', 'file_address' => '/about.html', 'description' => '了解华太云的服务定位、产品能力和发展方向。', 'children' => [
                ['name' => '公司简介', 'file_address' => '/about.html', 'description' => '了解华太云的服务定位、产品能力和发展方向。'],
                ['name' => '荣誉资质', 'file_address' => '/about.html', 'description' => '查看平台备案、合规资质和企业服务基础信息。'],
                ['name' => '最新公告', 'file_address' => '/news.html', 'description' => '获取平台动态、服务通知和重要信息更新。'],
            ]],
        ];

        $order = 0;
        foreach ($tree as $item) {
            $children = $item['children'] ?? [];
            unset($item['children']);
            $row = array_merge($item, [
                'theme' => $theme, 'language' => $language, 'parent_id' => 0, 'icon' => '',
                'show' => 1, 'blank' => 0, 'order' => $order++, 'create_time' => $time, 'update_time' => $time,
            ]);
            $parentId = $this->insertGetId($row);
            $childOrder = 0;
            foreach ($children as $child) {
                $this->insert(array_merge($child, [
                    'theme' => $theme, 'language' => $language, 'parent_id' => $parentId, 'icon' => '',
                    'show' => 1, 'blank' => 0, 'order' => $childOrder++, 'create_time' => $time, 'update_time' => $time,
                ]));
            }
        }

        return true;
    }
}