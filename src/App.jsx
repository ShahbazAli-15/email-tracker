import "./App.css"
import { useState, useEffect } from "react"
import Login from "./Login"
import { onAuthStateChanged } from "firebase/auth"
import { signOut } from "firebase/auth"
import {
  LayoutDashboard,
  Mail,
  Clock,
  MessageSquare,
  MailX,
  FileText,
} from "lucide-react"
import { auth, db } from "./firebase"
import {
  doc, 
  getDoc,
  collection,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot
} from "firebase/firestore"

const ADMIN_UID = "yAktNyRjayXwYRAK2bVx3b6eGVr2";

function App() {

  const [currentUser, setCurrentUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [userRole, setUserRole] = useState(null);
  const [roleLoading, setRoleLoading] = useState(true);
  const [emailsLoading, setEmailsLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setAuthLoading(false);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const loadUserRole = async () => {
      if (!currentUser) {
        setUserRole(null);
        setRoleLoading(false);
        return;
      }

      if (currentUser.uid === ADMIN_UID) {
        setUserRole("admin");
        setRoleLoading(false);
        return;
      }

      try {
        const userDoc = await getDoc(
          doc(db, "users", currentUser.uid)
        );

        if (userDoc.exists() && userDoc.data().role === "viewer") {
          setUserRole("viewer");
        } else {
          setUserRole(null);
        }
      } catch (error) {
        console.error("Error loading user role:", error);
        setUserRole(null);
      } finally {
        setRoleLoading(false);
      }
    };

    setRoleLoading(true);
    loadUserRole();
  }, [currentUser]);

  useEffect(() => {
    if (!currentUser || !userRole) return;

    setEmailsLoading(true);

    const emailsRef = collection(db, "emails");

    const unsubscribe = onSnapshot(
      emailsRef,
      (snapshot) => {
        const loadedEmails = snapshot.docs.map((item) => ({
          ...item.data()
        }));

        setEmails(loadedEmails);
        setEmailsLoading(false);
      },
      (error) => {
        console.error("Error loading Firestore emails:", error);
        alert("Error loading email records!");
        setEmailsLoading(false);
      }
    );

    return () => unsubscribe();

  }, [currentUser, userRole]);

  const [formData, setFormData] = useState({
    companyName: "",
    emailAddress: "",
    subject: "",
    dateSent: "",
    followUpDate: "",
    status: "Pending",
    remarks: ""
  });

  const [emails, setEmails] = useState(() => {
    try {
      const savedEmails = localStorage.getItem("emails");
      return savedEmails ? JSON.parse(savedEmails) : [];
    } catch (error) {
      console.error("Error Loading Emails:", error);
      return [];
    }
  });

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [sortOrder, setSortOrder] = useState("newest");
  const [activePage, setActivePage] = useState("Dashboard");

  useEffect(() => {
    if (!emailsLoading && currentUser) {
      localStorage.setItem(
        "emails",
        JSON.stringify(emails)
      );
    }
  }, [emails, emailsLoading, currentUser]);
  
  const [editingId, setEditingId] = useState(null);

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      if (editingId !== null) {
        const updatedEmail = {
          ...formData,
          id: editingId
        };

        await updateDoc(
          doc(db, "emails", String(editingId)),
          updatedEmail
        );

        alert("Email Record Updated Successfully!");

      } else {
        const newEmail = {
          ...formData,
          id: Date.now()
        };

        await setDoc(
          doc(db, "emails", String(newEmail.id)),
          newEmail
        );

        alert("Email Record Saved Successfully!");
      }

      setFormData({
        companyName: "",
        emailAddress: "",
        subject: "",
        dateSent: "",
        followUpDate: "",
        status: "Pending",
        remarks: ""
      });

      setEditingId(null);

    } catch (error) {
      console.error("Error saving email:", error);
      alert("Email could not be saved. Please try again!");
    }
  };

  const totalEmails = emails.length;
  const responsesReceived = emails.filter(
    (email) => email.status === "Received"
  ).length;
  const pendingEmails = emails.filter(
    (email) => email.status === "Pending"
  ).length;
  const noResponse = emails.filter(
    (email) => email.status === "No Response"
  ).length;

  const handleDelete = async (id) => {
    try {
      await deleteDoc(
        doc(db, "emails", String(id))
      );
    } catch (error) {
      console.error("Error deleting email:", error);
      alert("Email could not be deleted. Please try again!");
    }
  };

  const handleExport = () => {
    const headers = [
      "Company Name",
      "Email Address",
      "Subject",
      "Date Sent",
      "Follow-up Date",
      "Status",
      "Remarks"
    ];
    const rows = emails.map((email) => [
      email.companyName,
      email.emailAddress,
      email.subject,
      email.dateSent,
      email.followUpDate || "",
      email.status,
      email.remarks
    ]);

    const csvContent = [
      headers,
      ...rows
    ]
      .map((row) =>
        row.map((value) =>
          `"${String(value ?? "").replace(/"/g, '""')}"`
        ).join(",")
      )
      .join("\n");
      
    const blob = new Blob([csvContent], { 
      type: "text/csv;charset=utf-8;"
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "Email-Tracker-Report.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleBackup = () => {
    const backupData = JSON.stringify(emails, null, 2);
    const blob = new Blob([backupData], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "Email-Tracker-Backup.json";
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleRestore = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const restoredEmails = JSON.parse(event.target.result);
        if (!Array.isArray(restoredEmails)) {
          throw new Error("Invalid backup file");
        }
        setEmails(restoredEmails);
        alert("Backup restored successfully!");
      } catch (error) {
        alert("Invalid Backup File!");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleEdit = (email) => {
    setFormData({
      companyName: email.companyName,
      emailAddress: email.emailAddress,
      subject: email.subject,
      dateSent: email.dateSent,
      followUpDate: email.followUpDate || "",
      status: email.status,
      remarks: email.remarks
    });
    setEditingId(email.id); 
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error("Logout Error:", error);
    }
  };

  const filteredEmails = emails.filter((email) => {
    const matchesSearch =
      email.companyName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      email.emailAddress.toLowerCase().includes(searchTerm.toLowerCase()) ||
      email.subject.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus =
      statusFilter === "All" || email.status === statusFilter;
    
    return matchesSearch && matchesStatus;
  });

  const sortedEmails = [...filteredEmails].sort((a, b) => {
    if (sortOrder === "az") {
      return a.companyName.localeCompare(b.companyName);
    }
    if (sortOrder === "za") {
      return b.companyName.localeCompare(a.companyName);
    }
    if (sortOrder === "newest") {
      return new Date(b.dateSent) - new Date(a.dateSent);
    }
    if (sortOrder === "oldest") {
      return new Date(a.dateSent) - new Date(b.dateSent);
    }
    if (sortOrder === "followup-early") {
      return (a.followUpDate || "9999-12-31").localeCompare(
        b.followUpDate || "9999-12-31"
      );
    }
    if (sortOrder === "followup-late") {
      return (b.followUpDate || "").localeCompare(
        a.followUpDate || ""
      );
    }
    return 0;
  });

  console.log("Firebase Auth:", auth);
  console.log("Firebase Database:", db);

  if (authLoading || roleLoading) {
    return <p>Loading...</p>;
  }

  if (!currentUser) {
    return <Login />;
  }

  if (userRole === null) {
    return (
      <div>
        <h2>Access Denied</h2>
        <p>
          Your account has not been approved.
          Contact the administrator.
        </p>
      </div>
    );
  }

  if (emailsLoading) {
    return <p>Loading Emails Records...</p>
  }

  return (
    <div className="App">
      <aside className="sidebar">
        <h2>Email Tracker</h2>
        <nav>
          <p
            onClick={() => setActivePage("Dashboard")}
            className={activePage === "Dashboard" ? "active" : ""}
          >
            <LayoutDashboard size={18} />
            Dashboard
          </p>
          <p
            onClick={() => setActivePage("All Emails")}
            className={activePage === "All Emails" ? "active" : ""}
          >
            <Mail size={18} />
            All Emails
          </p>
          <p
            onClick={() => setActivePage("Pending Emails")}
            className={activePage === "Pending Emails" ? "active" : ""}
          >
            <Clock size={18} />
            Pending Emails
          </p>
          <p
            onClick={() => setActivePage("Responses")}
            className={activePage === "Responses" ? "active" : ""}
          >
            <MessageSquare size={18} />
            Responses
          </p>
          <p
            onClick={() => setActivePage("No Response")}
            className={activePage === "No Response" ? "active" : ""}
          >
            <MailX size={18} />
            No Response
          </p>
          <p
            onClick={() => setActivePage("Reports")}
            className={activePage === "Reports" ? "active" : ""}
          >
            <FileText size={18} />
            Reports
          </p>
        </nav>
        <button className="logout-btn" onClick={handleLogout}>
          Logout
        </button>
      </aside>
      <main className="main-content">
        
        {activePage === "Dashboard" && (
          <>        
            <h1>Dashboard</h1>
            <p>Welcome to your Email Management System.</p>

            <div className="stats-container">

              <div className="stat-card">
                <h3>Total Emails</h3>
                <h2>{totalEmails}</h2>
                <p>All emails sent</p>
              </div>

              <div className="stat-card">
                <h3>Responses Received</h3>
                <h2>{responsesReceived}</h2>
                <p>Replies received</p>
              </div>

              <div className="stat-card">
                <h3>Pending Emails</h3>
                <h2>{pendingEmails}</h2>
                <p>Waiting for response</p>
              </div>

              <div className="stat-card">
                <h3>No Response</h3>
                <h2>{noResponse}</h2>
                <p>No reply received</p>
              </div>
    
            </div>
          </>
        )}

        {(activePage === "Dashboard" || editingId !== null)&& (
          <>
            <section className="email-form-section">

              {userRole === "admin" && (
                <>
                  <h2>Add New Email</h2>

                  <form className="email-form" onSubmit={handleSubmit}>

                    <div className="form-group">
                      <label>Company Name</label>
                      <input
                        type="text"
                        name="companyName"
                        value={formData.companyName}
                        onChange={handleChange}
                        placeholder="Enter company name"
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label>Email Address</label>
                      <input
                        type="email"
                        name="emailAddress"
                        value={formData.emailAddress}
                        onChange={handleChange}
                        placeholder="Enter email address"
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label>Email Subject</label>
                      <input
                        type="text"
                        name="subject"
                        value={formData.subject}
                        onChange={handleChange}
                        placeholder="Enter e-mail subject"
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label>Date Sent</label>
                      <input
                        type="date"
                        name="dateSent"
                        value={formData.dateSent}
                        onChange={handleChange}
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label>Follow-up Date</label>
                      <input
                        type="date"
                        name="followUpDate"
                        value={formData.followUpDate}
                        onChange={handleChange}
                      />
                    </div>

                    <div className="form-group">
                      <label>Status</label>
                      <select
                        name="status"
                        value={formData.status}
                        onChange={handleChange}
                      >
                        <option value="Pending">Pending</option>
                        <option value="Received">Received</option>
                        <option value="Rejected">Rejected</option>
                        <option value="Selected">Selected</option>
                        <option value="No Response">No Response</option>
                      </select>
                    </div>

                    <div className="form-group">
                      <label>Remarks</label>
                      <textarea
                        name="remarks"
                        value={formData.remarks}
                        onChange={handleChange}
                        placeholder="Enter additional details"
                        rows="3"
                      ></textarea>
                    </div>

                    <button type="submit">
                      {editingId !== null ? 'Update Email' : 'Save Email'}
                    </button>

                    {editingId !== null && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(null);
                          setFormData({
                            companyName: '',
                            emailAddress: '',
                            subject: '',
                            dateSent: '',
                            status: 'Pending',
                            remarks: ''
                          });
                        }}
                      >
                        Cancel
                      </button>
                    )}

                  </form>
                </>
              )}
            </section>
          </>
        )}

        {activePage === "All Emails" && (
          <>
              <section className="email-form-section">

                <h2>All Emails Records</h2>

                <input
                    type="text"
                    placeholder="Search by company, email, or subject"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="search-input"
                />

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="status-filter"
                >
                  <option value="All">All Status</option>
                  <option value="Pending">Pending</option>
                  <option value="Received">Received</option>
                  <option value="Rejected">Rejected</option>
                  <option value="Selected">Selected</option>
                  <option value="Interview">Interview</option>
                  <option value="No Response">No Response</option>
                </select>

                <select
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                  className="status-filter"
                >
                  <option value="newest">Newest First</option>
                  <option value="oldest">Oldest First</option>
                  <option value="az">Company Name (A to Z)</option>
                  <option value="za">Company Name (Z to A)</option>
                  <option value="followup-early">Follow-up Date (Earliest First)</option>
                  <option value="followup-late">Follow-up Date (Latest First)</option>
                </select>

                {sortedEmails.length === 0 ? (
                  <p>No email records found.</p>
                ) : (
                  <div className="table-responsive">
                    <table>
                      <thead>
                        <tr>
                          <th>Company</th>
                          <th>Email</th>
                          <th>Subject</th>
                          <th>Date</th>
                          <th>Follow-up Date</th>
                          <th>Status</th>
                          <th className="action-column">Action</th>
                        </tr>
                      </thead>

                      <tbody>
                        {sortedEmails.map((email) => (
                          <tr key={email.id}>
                            <td>{email.companyName}</td>
                            <td>{email.emailAddress}</td>
                            <td>{email.subject}</td>
                            <td>{email.dateSent}</td>
                            <td>{email.followUpDate || "Not set"}</td>
                            <td>
                              <span className={`status-badge ${email.status.toLowerCase().replace(" ","-")}`}>
                                {email.status}
                              </span>
                            </td>
                            <td className="action-column">
                              <div className="action-buttons">
                                {userRole === "admin" && (
                                  <>
                                    <button
                                      className="edit-btn"
                                      onClick={() => handleEdit(email)}
                                    >
                                      Edit
                                    </button>
                                    <button
                                      className="delete-btn"
                                      onClick={() => handleDelete(email.id)}
                                    >
                                      Delete
                                    </button>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

              </section>
          </>
        )}

        {activePage === "Pending Emails" && (
          <section className="email-form-section">
            <h2>Pending Emails</h2>
            {emails.filter((email) => email.status === "Pending").length === 0 ? (
              <p>No pending emails found.</p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Company</th>
                    <th>Email</th>
                    <th>Subject</th>
                    <th>Date</th>
                    <th>Follow-up Date</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {emails.filter((email) => email.status === "Pending").map((email) => (
                    <tr key={email.id}>
                      <td>{email.companyName}</td>
                      <td>{email.emailAddress}</td>
                      <td>{email.subject}</td>
                      <td>{email.dateSent}</td>
                      <td>{email.followUpDate || "Not set"}</td>
                      <td>
                        <span className={`status-badge ${email.status.toLowerCase().replace(" ","-")}`}>
                          {email.status}
                        </span>
                      </td>
                      <td>
                        <div className="action-buttons">
                          {userRole === "admin" && (
                            <>
                              <button 
                                className="edit-btn"
                                onClick={() => handleEdit(email)}
                              >
                                Edit
                              </button>
                              <button
                                className="delete-btn"
                                onClick={() => handleDelete(email.id)}
                              >
                                Delete
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        )}

        {activePage === "Responses" && (
          <section className="email-form-section">
            <h2>Received Responses</h2>
            {emails.filter((email) => email.status === "Received").length === 0 ? (
              <p>No Responses Found.</p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Company</th>
                    <th>Email</th>
                    <th>Subject</th>
                    <th>Date</th>
                    <th>Follow-up Date</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {emails.filter((email) => email.status === "Received").map((email) => (
                    <tr key={email.id}>
                      <td>{email.companyName}</td>
                      <td>{email.emailAddress}</td>
                      <td>{email.subject}</td>
                      <td>{email.dateSent}</td>
                      <td>{email.followUpDate || "Not set"}</td>
                      <td>
                        <span className={`status-badge ${email.status.toLowerCase().replace(" ","-")}`}>
                          {email.status}
                        </span>
                      </td>
                      <td>
                        <div className="action-buttons">
                          {userRole === "admin" && (
                            <>
                              <button 
                                className="edit-btn"
                                onClick={() => handleEdit(email)}
                              >
                                Edit
                              </button>
                              <button
                                className="delete-btn"
                                onClick={() => handleDelete(email.id)}
                              >
                                Delete
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        )}

        {activePage === "No Response" && (
          <section className="email-form-section">
            <h2>No Response Emails</h2>
            {emails.filter((email) => email.status === "No Response").length === 0 ? (
              <p>No Emails Found.</p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Company</th>
                    <th>Email</th>
                    <th>Subject</th>
                    <th>Date</th>
                    <th>Follow-up Date</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {emails.filter((email) => email.status === "No Response").map((email) => (
                    <tr key={email.id}>
                      <td>{email.companyName}</td>
                      <td>{email.emailAddress}</td>
                      <td>{email.subject}</td>
                      <td>{email.dateSent}</td>
                      <td>{email.followUpDate || "Not set"}</td>
                      <td>
                        <span className={`status-badge ${email.status.toLowerCase().replace(" ","-")}`}>
                          {email.status}
                        </span>
                      </td>
                      <td>
                        <div className="action-buttons">
                          {userRole === "admin" && (
                            <>
                              <button 
                                className="edit-btn"
                                onClick={() => handleEdit(email)}
                              >
                                Edit
                              </button>
                              <button
                                className="delete-btn"
                                onClick={() => handleDelete(email.id)}
                              >
                                Delete
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        )}

        {activePage === "Reports" && (
          <section className="email-form-section">
            <h2>Email Tracking Reports</h2>
            <button
              className="export-btn"
              onClick={handleExport}
            >
              Export to Excel
            </button>
            {userRole === "admin" && (
              <>
                <button
                  className="backup-btn"
                  onClick={handleBackup}
                >
                  Download Backup
                </button>

                <label className="restore-btn">
                  Restore Backup
                  <input
                    type="file"
                    accept=".json"
                    onChange={handleRestore}
                    hidden
                  />
                </label>
              </>
            )}
            <div className="stats-container">

              <div className="stat-card">
                <h3>Total Emails</h3>
                <h2>{totalEmails}</h2>
              </div>

              <div className="stat-card">
                <h3>Responses Received</h3>
                <h2>{responsesReceived}</h2>
              </div>

              <div className="stat-card">
                <h3>Pending Emails</h3>
                <h2>{pendingEmails}</h2>
              </div>
              <div className="stat-card">
                <h3>No Response</h3>
                <h2>{noResponse}</h2>
              </div>

            </div>
          </section>
        )}

      </main>
    </div>
  )
}
export default App
