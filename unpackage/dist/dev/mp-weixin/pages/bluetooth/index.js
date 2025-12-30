"use strict";
const common_vendor = require("../../common/vendor.js");
const utils_bluetooth = require("../../utils/bluetooth.js");
const _sfc_main = {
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
      // 成功提示框
      showSuccessDialog: false,
      connectedDeviceName: "",
      connectedDeviceId: "",
      // 工具类
      bluetoothUtils: utils_bluetooth.bluetoothUtils
    };
  },
  computed: {
    bluetoothStatusClass() {
      return this.bluetoothEnabled ? "status-on" : "status-off";
    },
    connectionStatusClass() {
      return this.connectedDevice ? "status-connected" : "status-disconnected";
    }
  },
  onLoad() {
    this.initializeBluetooth();
  },
  onUnload() {
    this.cleanup();
  },
  methods: {
    // 初始化蓝牙
    async initializeBluetooth() {
      try {
        const status = await utils_bluetooth.bluetoothManager.checkBluetoothAdapter();
        if (status.success) {
          this.bluetoothEnabled = status.available;
          if (status.available) {
            utils_bluetooth.bluetoothManager.listenBluetoothState();
            utils_bluetooth.bluetoothManager.setOnDeviceUpdate(this.handleDeviceUpdate);
            utils_bluetooth.bluetoothManager.setOnStateChange(this.handleStateChange);
            await this.getConnectedDevices();
          }
        }
      } catch (error) {
        common_vendor.index.__f__("error", "at pages/bluetooth/index.vue:222", "初始化蓝牙失败:", error);
        this.showToast("初始化失败");
      }
    },
    // 蓝牙状态变化处理
    handleStateChange(state) {
      this.bluetoothEnabled = state.available;
      if (!state.available) {
        this.devices = [];
        this.connectedDevice = null;
        this.isScanning = false;
        this.showSuccessDialog = false;
      }
    },
    // 设备列表更新处理
    handleDeviceUpdate(devices) {
      this.devices = [...devices];
    },
    // 获取已连接的设备
    async getConnectedDevices() {
      try {
        const result = await utils_bluetooth.bluetoothManager.getConnectedDevices();
        if (result.success && result.devices.length > 0) {
          const device = result.devices[0];
          this.connectedDevice = {
            deviceId: device.deviceId,
            name: device.name || "已连接设备"
          };
        }
      } catch (error) {
        common_vendor.index.__f__("error", "at pages/bluetooth/index.vue:257", "获取已连接设备失败:", error);
      }
    },
    // 蓝牙控制
    async handleBluetoothControl() {
      if (this.isOperating)
        return;
      this.isOperating = true;
      try {
        if (this.bluetoothEnabled) {
          await this.closeBluetooth();
        } else {
          await this.openBluetooth();
        }
      } catch (error) {
        this.showToast("操作失败");
      } finally {
        this.isOperating = false;
      }
    },
    // 打开蓝牙
    async openBluetooth() {
      this.showLoading("正在开启蓝牙...");
      const result = await utils_bluetooth.bluetoothManager.openBluetoothAdapter();
      common_vendor.index.hideLoading();
      if (result.success) {
        this.bluetoothEnabled = true;
        utils_bluetooth.bluetoothManager.listenBluetoothState();
        utils_bluetooth.bluetoothManager.setOnDeviceUpdate(this.handleDeviceUpdate);
        utils_bluetooth.bluetoothManager.setOnStateChange(this.handleStateChange);
        this.showToast("蓝牙已开启");
      } else {
        this.showToast(result.error);
      }
    },
    // 关闭蓝牙
    async closeBluetooth() {
      this.showLoading("正在关闭蓝牙...");
      const result = await utils_bluetooth.bluetoothManager.closeBluetoothAdapter();
      common_vendor.index.hideLoading();
      if (result.success) {
        this.bluetoothEnabled = false;
        this.devices = [];
        this.connectedDevice = null;
        this.isScanning = false;
        this.showSuccessDialog = false;
        this.showToast("蓝牙已关闭");
      } else {
        this.showToast(result.error);
      }
    },
    // 开始搜索
    async startScan() {
      if (this.isOperating || this.isScanning)
        return;
      this.isOperating = true;
      this.showLoading("搜索中...");
      const result = await utils_bluetooth.bluetoothManager.startBluetoothDiscovery({
        duration: 15
      });
      common_vendor.index.hideLoading();
      this.isOperating = false;
      if (result.success) {
        this.isScanning = true;
        const timer = setInterval(() => {
          if (!this.isScanning) {
            clearInterval(timer);
            return;
          }
          this.scanTime++;
        }, 1e3);
        this.showToast("开始搜索设备");
      } else {
        this.showToast(result.error);
      }
    },
    // 停止搜索
    async stopScan() {
      const result = await utils_bluetooth.bluetoothManager.stopBluetoothDiscovery();
      if (result.success) {
        this.isScanning = false;
        this.scanTime = 0;
        this.showToast("搜索已停止");
      }
    },
    // 连接设备
    async connectDevice(device) {
      if (this.isDeviceConnected(device))
        return;
      this.isOperating = true;
      this.showLoading("连接中...");
      const result = await utils_bluetooth.bluetoothManager.connectDevice(device.deviceId);
      common_vendor.index.hideLoading();
      this.isOperating = false;
      if (result.success) {
        this.connectedDevice = result.device;
        this.connectedDeviceName = result.device.name || "未知设备";
        this.connectedDeviceId = utils_bluetooth.bluetoothUtils.formatDeviceId(result.device.deviceId);
        this.showSuccessDialog = true;
        setTimeout(() => {
          this.getDeviceServices();
        }, 500);
      } else {
        this.showToast("连接失败: " + result.error);
      }
    },
    // 断开连接
    async disconnect() {
      this.isOperating = true;
      const result = await utils_bluetooth.bluetoothManager.disconnectDevice();
      this.isOperating = false;
      if (result.success) {
        this.connectedDevice = null;
        this.showSuccessDialog = false;
        this.showToast("已断开连接");
      } else {
        this.showToast("断开失败: " + result.error);
      }
    },
    // 关闭成功提示框
    closeSuccessDialog() {
      this.showSuccessDialog = false;
    },
    // 获取设备服务
    async getDeviceServices() {
      if (!this.connectedDevice)
        return;
      const result = await utils_bluetooth.bluetoothManager.getDeviceServices(this.connectedDevice.deviceId);
      if (result.success && result.services.length > 0) {
        common_vendor.index.__f__("log", "at pages/bluetooth/index.vue:433", "设备服务:", result.services);
      }
    },
    // 判断设备是否已连接
    isDeviceConnected(device) {
      return this.connectedDevice && this.connectedDevice.deviceId === device.deviceId;
    },
    // 获取信号强度类
    getSignalClass(rssi) {
      const level = utils_bluetooth.bluetoothUtils.getRssiLevel(rssi);
      return `signal-${level}`;
    },
    // 显示加载框
    showLoading(title = "加载中...") {
      common_vendor.index.showLoading({
        title,
        mask: true
      });
    },
    // 显示提示
    showToast(title, icon = "none") {
      common_vendor.index.showToast({
        title,
        icon,
        duration: 2e3
      });
    },
    // 清理资源
    cleanup() {
      utils_bluetooth.bluetoothManager.cleanup();
    }
  }
};
function _sfc_render(_ctx, _cache, $props, $setup, $data, $options) {
  return common_vendor.e({
    a: common_vendor.t($data.bluetoothEnabled ? "已开启" : "已关闭"),
    b: common_vendor.n($options.bluetoothStatusClass),
    c: common_vendor.t($data.connectedDevice ? "已连接" : "未连接"),
    d: common_vendor.n($options.connectionStatusClass),
    e: $data.connectedDevice
  }, $data.connectedDevice ? {
    f: common_vendor.t($data.connectedDevice.name || "未知设备")
  } : {}, {
    g: common_vendor.t($data.bluetoothEnabled ? "关闭蓝牙" : "检测并开启蓝牙"),
    h: $data.isOperating,
    i: common_vendor.o((...args) => $options.handleBluetoothControl && $options.handleBluetoothControl(...args)),
    j: $data.bluetoothEnabled
  }, $data.bluetoothEnabled ? common_vendor.e({
    k: $data.isOperating || $data.isScanning || $data.connectedDevice,
    l: common_vendor.o((...args) => $options.startScan && $options.startScan(...args)),
    m: $data.isScanning
  }, $data.isScanning ? {
    n: common_vendor.t($data.scanTime),
    o: common_vendor.o((...args) => $options.stopScan && $options.stopScan(...args))
  } : {}) : {}, {
    p: $data.connectedDevice
  }, $data.connectedDevice ? {
    q: $data.isOperating,
    r: common_vendor.o((...args) => $options.disconnect && $options.disconnect(...args))
  } : {}, {
    s: $data.devices.length > 0
  }, $data.devices.length > 0 ? {
    t: common_vendor.t($data.devices.length),
    v: common_vendor.f($data.devices, (device, k0, i0) => {
      return common_vendor.e({
        a: common_vendor.t(device.name || "未知设备"),
        b: common_vendor.t($data.bluetoothUtils.formatDeviceId(device.deviceId)),
        c: common_vendor.n($options.getSignalClass(device.RSSI)),
        d: common_vendor.t(device.RSSI || "N/A"),
        e: $options.isDeviceConnected(device)
      }, $options.isDeviceConnected(device) ? {} : {}, {
        f: device.deviceId,
        g: $options.isDeviceConnected(device) ? 1 : "",
        h: common_vendor.o(($event) => $options.connectDevice(device), device.deviceId)
      });
    })
  } : {}, {
    w: $data.devices.length === 0 && $data.bluetoothEnabled
  }, $data.devices.length === 0 && $data.bluetoothEnabled ? {} : {}, {
    x: $data.showSuccessDialog
  }, $data.showSuccessDialog ? common_vendor.e({
    y: common_vendor.t($data.connectedDeviceName),
    z: $data.connectedDeviceId
  }, $data.connectedDeviceId ? {
    A: common_vendor.t($data.connectedDeviceId)
  } : {}, {
    B: common_vendor.o((...args) => $options.closeSuccessDialog && $options.closeSuccessDialog(...args)),
    C: common_vendor.o(() => {
    }),
    D: common_vendor.o((...args) => $options.closeSuccessDialog && $options.closeSuccessDialog(...args))
  }) : {});
}
const MiniProgramPage = /* @__PURE__ */ common_vendor._export_sfc(_sfc_main, [["render", _sfc_render], ["__scopeId", "data-v-8797e704"]]);
wx.createPage(MiniProgramPage);
//# sourceMappingURL=../../../.sourcemap/mp-weixin/pages/bluetooth/index.js.map
