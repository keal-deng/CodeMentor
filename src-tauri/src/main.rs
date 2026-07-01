// 阻止 Windows 上运行时出现控制台窗口
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    codementor_lib::run()
}
