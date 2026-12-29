# The certificate worker, sending to the fake Gmail server.
import os
import sys,ssl,smtplib
sys.path.insert(0,os.environ["ROOT"] + "/certificates-worker")
o=smtplib.SMTP_SSL
class S(o):
    def __init__(s,*a,**k): super().__init__(*a,context=ssl._create_unverified_context(),**k)
smtplib.SMTP_SSL=S
import app; sys.exit(app.main())
