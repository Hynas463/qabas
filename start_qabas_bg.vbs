Set WshShell = CreateObject("WScript.Shell")
WshShell.CurrentDirectory = "C:\Users\HG\Desktop\qabas_audio"
WshShell.Run """C:\Users\HG\AppData\Local\Programs\Python\Python310\pythonw.exe"" qabas_tts_server.py --lan", 0, False
