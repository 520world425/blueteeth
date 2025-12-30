<template>
  <view class="bluetooth-page">
    <!-- 顶部状态栏 -->
    <view class="status-bar">
      <view class="status-item">
        <text class="status-label">蓝牙状态：</text>
        <view class="status-value" :class="bluetoothStatusClass">
          {{ bluetoothEnabled ? '已开启' : '已关闭' }}
        </view>
      </view>
      
      <view class="status-item">
        <text class="status-label">连接状态：</text>
        <view class="status-value" :class="connectionStatusClass">
          {{ connectedDevice ? '已连接' : '未连接' }}
        </view>
      </view>
      
      <!-- 新增：链接设备展示区域 -->
      <view v-if="connectedDevice" class="connected-device-area">
        <view class="connected-device-header">
          <text class="connected-title">📱 当前链接设备</text>
        </view>
        
        <view class="connected-device-card">
          <view class="device-icon">
            <text class="icon">🔗</text>
          </view>
          
          <view class="device-details">
            <view class="device-name-row">
              <text class="device-name-label">设备名称：</text>
              <text class="device-name-value">{{ connectedDevice.name || '未知设备' }}</text>
            </view>
            
            <view class="device-info-row">
              <view class="info-column">
                <text class="info-label">设备ID：</text>
                <text class="info-value">{{ bluetoothUtils.formatDeviceId(connectedDevice.deviceId) }}</text>
              </view>
              
              <view class="info-column">
                <text class="info-label">链接时间：</text>
                <text class="info-value">{{ connectTime || '刚刚' }}</text>
              </view>
            </view>
            
            <view class="connection-stats">
              <view class="stat-item">
                <text class="stat-icon">📶</text>
                <text class="stat-text">信号稳定</text>
              </view>
              
              <view class="stat-item">
                <text class="stat-icon">⚡</text>
                <text class="stat-text">传输正常</text>
              </view>
              
              <view class="stat-item">
                <text class="stat-icon">🛡️</text>
                <text class="stat-text">已配对</text>
              </view>
            </view>
          </view>
          
          <view class="device-status">
            <view class="status-indicator">
              <text class="indicator-dot connected"></text>
              <text class="indicator-text">在线</text>
            </view>
          </view>
        </view>
        
        <view class="device-actions">
          <button class="action-btn small" @tap="showDeviceInfo">
            <text class="btn-icon">ℹ️</text>
            <text class="btn-text">详细信息</text>
          </button>
          
          <button class="action-btn small secondary" @tap="sendTestData">
            <text class="btn-icon">📤</text>
            <text class="btn-text">发送测试</text>
          </button>
          
          <button class="action-btn small warn" @tap="showDisconnectConfirm">
            <text class="btn-icon">🔌</text>
            <text class="btn-text">断开链接</text>
          </button>
        </view>
      </view>
      
      <view v-if="connectedDevice" class="device-info">
        <text class="info-label">设备：</text>
        <text class="info-name">{{ connectedDevice.name || '未知设备' }}</text>
      </view>
    </view>

    <!-- 控制按钮 -->
    <view class="control-area">
      <button 
        class="control-btn primary" 
        :disabled="isOperating" 
        @tap="handleBluetoothControl"
      >
        {{ bluetoothEnabled ? '关闭蓝牙' : '检测并开启蓝牙' }}
      </button>
      
      <view class="scan-controls" v-if="bluetoothEnabled">
        <button 
          class="control-btn" 
          :disabled="isOperating || isScanning || connectedDevice" 
          @tap="startScan"
        >
          搜索设备
        </button>
        
        <button 
          class="control-btn stop" 
          v-if="isScanning" 
          @tap="stopScan"
        >
          停止搜索 ({{ scanTime }}s)
        </button>
      </view>
      
      <button 
        class="control-btn warn" 
        v-if="connectedDevice" 
        :disabled="isOperating" 
        @tap="disconnect"
      >
        断开连接
      </button>
    </view>

    <!-- 设备列表 -->
    <view v-if="devices.length > 0" class="device-list-area">
      <view class="section-header">
        <text class="section-title">发现设备 ({{ devices.length }})</text>
        <text class="section-hint">点击设备名称连接</text>
      </view>
      
      <scroll-view class="device-list" scroll-y>
        <view 
          v-for="device in devices" 
          :key="device.deviceId"
          class="device-item"
          :class="{ 'connected': isDeviceConnected(device) }"
          @tap="connectDevice(device)"
        >
          <view class="device-icon">
            <text class="icon">📱</text>
          </view>
          
          <view class="device-content">
            <text class="device-name">{{ device.name || '未知设备' }}</text>
            <view class="device-meta">
              <text class="device-id">{{ bluetoothUtils.formatDeviceId(device.deviceId) }}</text>
              <view class="signal-info">
                <view class="signal-dots" :class="getSignalClass(device.RSSI)">
                  <text class="dot"></text>
                  <text class="dot"></text>
                  <text class="dot"></text>
                  <text class="dot"></text>
                </view>
                <text class="signal-value">{{ device.RSSI || 'N/A' }} dBm</text>
              </view>
            </view>
          </view>
          
          <view class="device-action">
            <view v-if="isDeviceConnected(device)" class="connected-indicator">
              <text class="indicator-dot"></text>
              <text class="indicator-text">已连接</text>
            </view>
            <text v-else class="connect-text">连接</text>
          </view>
        </view>
      </scroll-view>
    </view>

    <!-- 空状态提示 -->
    <view v-if="devices.length === 0 && bluetoothEnabled" class="empty-state">
      <text class="empty-icon">🔍</text>
      <text class="empty-text">未发现蓝牙设备</text>
      <text class="empty-hint">点击上方"搜索设备"按钮开始搜索</text>
    </view>

    <!-- 使用提示 -->
    <view class="tips-area">
      <view class="tips-header">
        <text class="tips-icon">💡</text>
        <text class="tips-title">使用提示</text>
      </view>
      <view class="tips-content">
        <text class="tip">1. 确保手机蓝牙已开启</text>
        <text class="tip">2. 目标设备需处于可被发现状态</text>
        <text class="tip">3. 首次使用需要授权蓝牙权限</text>
        <text class="tip">4. 连接后可能需要手动配对</text>
      </view>
    </view>

    <!-- 连接成功提示框 -->
    <view v-if="showSuccessDialog" class="success-dialog-overlay" @tap="closeSuccessDialog">
      <view class="success-dialog" @tap.stop>
        <view class="success-icon">✅</view>
        <text class="success-title">蓝牙连接成功</text>
        <view class="success-content">
          <view class="success-item">
            <text class="success-label">设备名称：</text>
            <text class="success-value">{{ connectedDeviceName }}</text>
          </view>
          <view class="success-item" v-if="connectedDeviceId">
            <text class="success-label">设备ID：</text>
            <text class="success-value">{{ connectedDeviceId }}</text>
          </view>
        </view>
        <button class="confirm-btn" @tap="closeSuccessDialog">确定</button>
      </view>
    </view>
  </view>
</template>

<script>
import { bluetoothManager, bluetoothUtils } from '@/utils/bluetooth.js'

export default {
  data() {
    return {
      // 蓝牙状态
      bluetoothEnabled: false,
      isOperating: false,
      
      // 设备列表
      devices: [],
      connectedDevice: null,
      
      // 搜索状态
      isScanning: false,
      scanTime: 0,
      
      // 连接时间
      connectTime: '',
      
      // 成功提示框
      showSuccessDialog: false,
      connectedDeviceName: '',
      connectedDeviceId: '',
      
      // 工具类
      bluetoothUtils
    }
  },
  
  computed: {
    bluetoothStatusClass() {
      return this.bluetoothEnabled ? 'status-on' : 'status-off'
    },
    
    connectionStatusClass() {
      return this.connectedDevice ? 'status-connected' : 'status-disconnected'
    }
  },
  
  onLoad() {
    this.initializeBluetooth()
  },
  
  onUnload() {
    this.cleanup()
  },
  
  methods: {
    // 初始化蓝牙
    async initializeBluetooth() {
      try {
        // 检查蓝牙状态
        const status = await bluetoothManager.checkBluetoothAdapter()
        
        if (status.success) {
          this.bluetoothEnabled = status.available
          
          if (status.available) {
            // 监听蓝牙状态变化
            bluetoothManager.listenBluetoothState()
            
            // 监听设备更新
            bluetoothManager.setOnDeviceUpdate(this.handleDeviceUpdate)
            
            // 监听蓝牙状态变化
            bluetoothManager.setOnStateChange(this.handleStateChange)
            
            // 尝试获取已连接的设备
            await this.getConnectedDevices()
          }
        }
      } catch (error) {
        console.error('初始化蓝牙失败:', error)
        this.showToast('初始化失败')
      }
    },
    
    // 蓝牙状态变化处理
    handleStateChange(state) {
      this.bluetoothEnabled = state.available
      
      if (!state.available) {
        this.devices = []
        this.connectedDevice = null
        this.isScanning = false
        this.showSuccessDialog = false
        this.connectTime = ''
      }
    },
    
    // 设备列表更新处理
    handleDeviceUpdate(devices) {
      this.devices = [...devices]
    },
    
    // 获取已连接的设备
    async getConnectedDevices() {
      try {
        const result = await bluetoothManager.getConnectedDevices()
        if (result.success && result.devices.length > 0) {
          // 如果已经有连接的设备，更新状态
          const device = result.devices[0]
          this.connectedDevice = {
            deviceId: device.deviceId,
            name: device.name || '已连接设备'
          }
          
          // 设置连接时间
          this.setConnectTime()
        }
      } catch (error) {
        console.error('获取已连接设备失败:', error)
      }
    },
    
    // 设置连接时间
    setConnectTime() {
      const now = new Date()
      this.connectTime = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')}`
    },
    
    // 蓝牙控制
    async handleBluetoothControl() {
      if (this.isOperating) return
      
      this.isOperating = true
      
      try {
        if (this.bluetoothEnabled) {
          // 关闭蓝牙
          await this.closeBluetooth()
        } else {
          // 打开蓝牙
          await this.openBluetooth()
        }
      } catch (error) {
        this.showToast('操作失败')
      } finally {
        this.isOperating = false
      }
    },
    
    // 打开蓝牙
    async openBluetooth() {
      this.showLoading('正在开启蓝牙...')
      
      const result = await bluetoothManager.openBluetoothAdapter()
      
      uni.hideLoading()
      
      if (result.success) {
        this.bluetoothEnabled = true
        
        // 监听蓝牙状态
        bluetoothManager.listenBluetoothState()
        bluetoothManager.setOnDeviceUpdate(this.handleDeviceUpdate)
        bluetoothManager.setOnStateChange(this.handleStateChange)
        
        this.showToast('蓝牙已开启')
      } else {
        this.showToast(result.error)
      }
    },
    
    // 关闭蓝牙
    async closeBluetooth() {
      this.showLoading('正在关闭蓝牙...')
      
      const result = await bluetoothManager.closeBluetoothAdapter()
      
      uni.hideLoading()
      
      if (result.success) {
        this.bluetoothEnabled = false
        this.devices = []
        this.connectedDevice = null
        this.isScanning = false
        this.showSuccessDialog = false
        this.connectTime = ''
        
        this.showToast('蓝牙已关闭')
      } else {
        this.showToast(result.error)
      }
    },
    
    // 开始搜索
    async startScan() {
      if (this.isOperating || this.isScanning) return
      
      this.isOperating = true
      this.showLoading('搜索中...')
      
      const result = await bluetoothManager.startBluetoothDiscovery({
        duration: 15
      })
      
      uni.hideLoading()
      this.isOperating = false
      
      if (result.success) {
        this.isScanning = true
        
        // 启动计时器
        const timer = setInterval(() => {
          if (!this.isScanning) {
            clearInterval(timer)
            return
          }
          this.scanTime++
        }, 1000)
        
        this.showToast('开始搜索设备')
      } else {
        this.showToast(result.error)
      }
    },
    
    // 停止搜索
    async stopScan() {
      const result = await bluetoothManager.stopBluetoothDiscovery()
      
      if (result.success) {
        this.isScanning = false
        this.scanTime = 0
        this.showToast('搜索已停止')
      }
    },
    
    // 连接设备
    async connectDevice(device) {
      if (this.isDeviceConnected(device)) return
      
      this.isOperating = true
      this.showLoading('连接中...')
      
      const result = await bluetoothManager.connectDevice(device.deviceId)
      
      uni.hideLoading()
      this.isOperating = false
      
      if (result.success) {
        this.connectedDevice = result.device
        this.connectedDeviceName = result.device.name || '未知设备'
        this.connectedDeviceId = bluetoothUtils.formatDeviceId(result.device.deviceId)
        
        // 设置连接时间
        this.setConnectTime()
        
        // 显示连接成功提示框
        this.showSuccessDialog = true
        
        // 自动关闭提示框（可选）
        // setTimeout(() => {
        //   if (this.showSuccessDialog) {
        //     this.showSuccessDialog = false
        //   }
        // }, 5000)
        
        // 连接成功后获取服务
        setTimeout(() => {
          this.getDeviceServices()
        }, 500)
      } else {
        this.showToast('连接失败: ' + result.error)
      }
    },
    
    // 断开连接
    async disconnect() {
      this.isOperating = true
      
      const result = await bluetoothManager.disconnectDevice()
      
      this.isOperating = false
      
      if (result.success) {
        this.connectedDevice = null
        this.connectTime = ''
        this.showSuccessDialog = false
        this.showToast('已断开连接')
      } else {
        this.showToast('断开失败: ' + result.error)
      }
    },
    
    // 显示设备信息
    showDeviceInfo() {
      uni.showModal({
        title: '设备详细信息',
        content: `设备名称：${this.connectedDevice.name || '未知设备'}\n设备ID：${bluetoothUtils.formatDeviceId(this.connectedDevice.deviceId)}\n连接时间：${this.connectTime}\n连接状态：已连接`,
        showCancel: false,
        confirmText: '确定'
      })
    },
    
    // 发送测试数据
    async sendTestData() {
      if (!this.connectedDevice) return
      
      this.showLoading('发送测试数据...')
      
      try {
        // 这里可以调用蓝牙发送数据的接口
        // const result = await bluetoothManager.sendData('test_data')
        
        // 模拟发送成功
        setTimeout(() => {
          uni.hideLoading()
          this.showToast('测试数据发送成功', 'success')
        }, 1000)
      } catch (error) {
        uni.hideLoading()
        this.showToast('发送失败')
      }
    },
    
    // 显示断开确认对话框
    showDisconnectConfirm() {
      uni.showModal({
        title: '确认断开',
        content: `确定要断开与设备"${this.connectedDevice.name || '未知设备'}"的连接吗？`,
        success: (res) => {
          if (res.confirm) {
            this.disconnect()
          }
        }
      })
    },
    
    // 关闭成功提示框
    closeSuccessDialog() {
      this.showSuccessDialog = false
    },
    
    // 获取设备服务
    async getDeviceServices() {
      if (!this.connectedDevice) return
      
      const result = await bluetoothManager.getDeviceServices(this.connectedDevice.deviceId)
      
      if (result.success && result.services.length > 0) {
        console.log('设备服务:', result.services)
        // 这里可以进一步获取特征值等操作
      }
    },
    
    // 判断设备是否已连接
    isDeviceConnected(device) {
      return this.connectedDevice && this.connectedDevice.deviceId === device.deviceId
    },
    
    // 获取信号强度类
    getSignalClass(rssi) {
      const level = bluetoothUtils.getRssiLevel(rssi)
      return `signal-${level}`
    },
    
    // 显示加载框
    showLoading(title = '加载中...') {
      uni.showLoading({
        title,
        mask: true
      })
    },
    
    // 显示提示
    showToast(title, icon = 'none') {
      uni.showToast({
        title,
        icon,
        duration: 2000
      })
    },
    
    // 清理资源
    cleanup() {
      bluetoothManager.cleanup()
    }
  }
}
</script>

<style scoped>
.bluetooth-page {
  padding: 20rpx;
  min-height: 100vh;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}

/* 状态栏 */
.status-bar {
  background: rgba(255, 255, 255, 0.95);
  border-radius: 16rpx;
  padding: 24rpx;
  margin-bottom: 24rpx;
  box-shadow: 0 4rpx 12rpx rgba(0, 0, 0, 0.1);
}

.status-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16rpx;
}

.status-label {
  font-size: 28rpx;
  color: #666;
  font-weight: 500;
}

.status-value {
  font-size: 28rpx;
  font-weight: 600;
  padding: 6rpx 16rpx;
  border-radius: 20rpx;
  min-width: 100rpx;
  text-align: center;
}

.status-on {
  background: #e8f5e9;
  color: #2e7d32;
}

.status-off {
  background: #ffebee;
  color: #c62828;
}

.status-connected {
  background: #e3f2fd;
  color: #1565c0;
}

.status-disconnected {
  background: #f5f5f5;
  color: #757575;
}

/* 新增：链接设备展示区域 */
.connected-device-area {
  margin-top: 20rpx;
  border-top: 1rpx solid #eee;
  padding-top: 20rpx;
}

.connected-device-header {
  display: flex;
  align-items: center;
  margin-bottom: 16rpx;
}

.connected-title {
  font-size: 28rpx;
  font-weight: 600;
  color: #333;
}

.connected-device-card {
  background: linear-gradient(135deg, #f0f5ff 0%, #e6eeff 100%);
  border-radius: 16rpx;
  padding: 20rpx;
  display: flex;
  align-items: center;
  border: 2rpx solid #667eea;
  margin-bottom: 16rpx;
}

.device-icon {
  margin-right: 20rpx;
}

.device-icon .icon {
  font-size: 56rpx;
}

.device-details {
  flex: 1;
}

.device-name-row {
  display: flex;
  align-items: center;
  margin-bottom: 12rpx;
}

.device-name-label {
  font-size: 28rpx;
  color: #666;
  font-weight: 500;
  min-width: 140rpx;
}

.device-name-value {
  font-size: 30rpx;
  font-weight: 600;
  color: #333;
  flex: 1;
  word-break: break-all;
}

.device-info-row {
  display: flex;
  margin-bottom: 16rpx;
  gap: 20rpx;
}

.info-column {
  flex: 1;
}

.info-label {
  font-size: 24rpx;
  color: #888;
  display: block;
  margin-bottom: 4rpx;
}

.info-value {
  font-size: 26rpx;
  color: #555;
  font-weight: 500;
  word-break: break-all;
  font-family: 'Courier New', monospace;
}

.connection-stats {
  display: flex;
  gap: 16rpx;
}

.stat-item {
  display: flex;
  align-items: center;
  background: rgba(255, 255, 255, 0.8);
  padding: 8rpx 16rpx;
  border-radius: 20rpx;
  gap: 6rpx;
}

.stat-icon {
  font-size: 22rpx;
}

.stat-text {
  font-size: 22rpx;
  color: #555;
}

.device-status {
  margin-left: 20rpx;
}

.status-indicator {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8rpx;
}

.indicator-dot {
  width: 16rpx;
  height: 16rpx;
  border-radius: 50%;
}

.indicator-dot.connected {
  background: #4caf50;
  animation: pulse 2s infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
}

.indicator-text {
  font-size: 22rpx;
  color: #4caf50;
  font-weight: 500;
}

.device-actions {
  display: flex;
  gap: 12rpx;
}

.action-btn {
  flex: 1;
  height: 60rpx;
  line-height: 60rpx;
  border-radius: 30rpx;
  font-size: 26rpx;
  border: none;
  background: #f0f5ff;
  color: #667eea;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  transition: all 0.3s;
}

.action-btn.small {
  height: 56rpx;
  line-height: 56rpx;
  font-size: 24rpx;
}

.action-btn:active {
  opacity: 0.8;
  transform: scale(0.98);
}

.action-btn.secondary {
  background: #e8f5e9;
  color: #2e7d32;
}

.action-btn.warn {
  background: #ffebee;
  color: #c62828;
}

.btn-icon {
  font-size: 22rpx;
}

.btn-text {
  font-weight: 500;
}

.device-info {
  padding-top: 16rpx;
  border-top: 1rpx solid #eee;
  display: flex;
  align-items: center;
}

.info-label {
  font-size: 26rpx;
  color: #666;
  margin-right: 8rpx;
}

.info-name {
  font-size: 26rpx;
  color: #333;
  font-weight: 500;
}

/* 控制区域 */
.control-area {
  background: rgba(255, 255, 255, 0.95);
  border-radius: 16rpx;
  padding: 24rpx;
  margin-bottom: 24rpx;
  box-shadow: 0 4rpx 12rpx rgba(0, 0, 0, 0.1);
}

.control-btn {
  margin-bottom: 16rpx;
  height: 88rpx;
  line-height: 88rpx;
  border-radius: 44rpx;
  font-size: 32rpx;
  font-weight: 500;
  transition: all 0.3s;
  border: none;
  width: 100%;
}

.control-btn.primary {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
}

.control-btn.stop {
  background: linear-gradient(135deg, #ff6b6b 0%, #ee5a24 100%);
  color: white;
}

.control-btn.warn {
  background: linear-gradient(135deg, #ff9966 0%, #ff5e62 100%);
  color: white;
}

.control-btn:disabled {
  opacity: 0.5;
}

.scan-controls {
  display: flex;
  gap: 16rpx;
}

.scan-controls .control-btn {
  margin-bottom: 0;
  flex: 1;
}

/* 设备列表 */
.device-list-area {
  background: rgba(255, 255, 255, 0.95);
  border-radius: 16rpx;
  padding: 24rpx;
  margin-bottom: 24rpx;
  box-shadow: 0 4rpx 12rpx rgba(0, 0, 0, 0.1);
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20rpx;
  padding-bottom: 16rpx;
  border-bottom: 1rpx solid #eee;
}

.section-title {
  font-size: 32rpx;
  font-weight: 600;
  color: #333;
}

.section-hint {
  font-size: 24rpx;
  color: #999;
}

.device-list {
  max-height: 500rpx;
}

.device-item {
  display: flex;
  align-items: center;
  padding: 24rpx;
  background: white;
  border-radius: 12rpx;
  margin-bottom: 12rpx;
  border: 2rpx solid #f0f0f0;
  transition: all 0.3s;
}

.device-item:active {
  background: #f8f9fa;
  transform: translateY(-2rpx);
}

.device-item.connected {
  border-color: #667eea;
  background: #f0f5ff;
}

.device-icon {
  margin-right: 20rpx;
}

.device-icon .icon {
  font-size: 48rpx;
}

.device-content {
  flex: 1;
}

.device-name {
  display: block;
  font-size: 32rpx;
  font-weight: 600;
  color: #333;
  margin-bottom: 8rpx;
}

.device-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.device-id {
  font-size: 24rpx;
  color: #999;
  font-family: 'Courier New', monospace;
}

.signal-info {
  display: flex;
  align-items: center;
  gap: 8rpx;
}

.signal-dots {
  display: flex;
  gap: 4rpx;
}

.dot {
  display: inline-block;
  width: 6rpx;
  height: 16rpx;
  background: #ddd;
  border-radius: 2rpx;
}

.signal-strong .dot:nth-child(1),
.signal-strong .dot:nth-child(2),
.signal-strong .dot:nth-child(3),
.signal-strong .dot:nth-child(4) {
  background: #4caf50;
}

.signal-good .dot:nth-child(1),
.signal-good .dot:nth-child(2),
.signal-good .dot:nth-child(3) {
  background: #ff9800;
}

.signal-weak .dot:nth-child(1),
.signal-weak .dot:nth-child(2) {
  background: #f44336;
}

.signal-very-weak .dot:nth-child(1) {
  background: #9e9e9e;
}

.signal-value {
  font-size: 22rpx;
  color: #666;
  min-width: 80rpx;
}

.device-action {
  margin-left: 20rpx;
}

.connected-indicator {
  display: flex;
  align-items: center;
  gap: 8rpx;
}

.indicator-dot {
  width: 12rpx;
  height: 12rpx;
  background: #4caf50;
  border-radius: 50%;
  animation: pulse 2s infinite;
}

.indicator-text {
  font-size: 24rpx;
  color: #4caf50;
  font-weight: 500;
}

.connect-text {
  font-size: 28rpx;
  color: #667eea;
  font-weight: 500;
}

/* 空状态 */
.empty-state {
  background: rgba(255, 255, 255, 0.95);
  border-radius: 16rpx;
  padding: 60rpx 24rpx;
  text-align: center;
  margin-bottom: 24rpx;
}

.empty-icon {
  display: block;
  font-size: 80rpx;
  margin-bottom: 20rpx;
}

.empty-text {
  display: block;
  font-size: 32rpx;
  color: #333;
  font-weight: 500;
  margin-bottom: 12rpx;
}

.empty-hint {
  display: block;
  font-size: 26rpx;
  color: #999;
}

/* 使用提示 */
.tips-area {
  background: rgba(255, 255, 255, 0.95);
  border-radius: 16rpx;
  padding: 24rpx;
  box-shadow: 0 4rpx 12rpx rgba(0, 0, 0, 0.1);
}

.tips-header {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-bottom: 20rpx;
}

.tips-icon {
  font-size: 32rpx;
}

.tips-title {
  font-size: 28rpx;
  font-weight: 600;
  color: #333;
}

.tips-content {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.tip {
  font-size: 26rpx;
  color: #666;
  line-height: 1.6;
}

/* 连接成功提示框 */
.success-dialog-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 1000;
  animation: fadeIn 0.3s ease;
}

@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

.success-dialog {
  background: white;
  border-radius: 24rpx;
  width: 600rpx;
  padding: 40rpx;
  box-shadow: 0 10rpx 40rpx rgba(0, 0, 0, 0.2);
  animation: slideUp 0.3s ease;
}

@keyframes slideUp {
  from {
    opacity: 0;
    transform: translateY(60rpx);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.success-icon {
  font-size: 80rpx;
  text-align: center;
  margin-bottom: 20rpx;
}

.success-title {
  display: block;
  text-align: center;
  font-size: 36rpx;
  font-weight: 600;
  color: #2e7d32;
  margin-bottom: 30rpx;
}

.success-content {
  margin-bottom: 30rpx;
  padding: 20rpx;
  background: #f5f5f5;
  border-radius: 12rpx;
}

.success-item {
  display: flex;
  margin-bottom: 16rpx;
  align-items: flex-start;
}

.success-item:last-child {
  margin-bottom: 0;
}

.success-label {
  font-size: 28rpx;
  color: #666;
  font-weight: 500;
  min-width: 120rpx;
}

.success-value {
  font-size: 28rpx;
  color: #333;
  flex: 1;
  word-break: break-all;
  font-family: 'Courier New', monospace;
}

.confirm-btn {
  height: 80rpx;
  line-height: 80rpx;
  background: linear-gradient(135deg, #4caf50 0%, #2e7d32 100%);
  color: white;
  border: none;
  border-radius: 40rpx;
  font-size: 32rpx;
  font-weight: 500;
  width: 100%;
  transition: all 0.3s;
}

.confirm-btn:active {
  opacity: 0.9;
  transform: scale(0.98);
}

/* 响应式设计 */
@media (min-width: 750px) {
  .bluetooth-page {
    max-width: 600px;
    margin: 0 auto;
    padding: 40rpx 20rpx;
  }
  
  .success-dialog {
    width: 500px;
  }
}
</style>