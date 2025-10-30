# Renault - Car & Parts Management System

<p align="center">
  <img src="https://img.shields.io/badge/Angular-DD0031?style=for-the-badge&logo=angular&logoColor=white" alt="Angular"/>
  <img src="https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js"/>
  <img src="https://img.shields.io/badge/Express-000000?style=for-the-badge&logo=express&logoColor=white" alt="Express"/>
  <img src="https://img.shields.io/badge/PostgreSQL-316192?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL"/>
</p>

---

> **A comprehensive car and parts management system built to track vehicle inventory, manage parts, and streamline maintenance workflows, improving operational efficiency for automotive businesses.**

<!-- 
**💡 Pro-Tip:** Add a high-quality screenshot or a short GIF of your application here to impress visitors!
<p align="center">
  <img src="link_to_your_screenshot.png" alt="Application Screenshot" width="700"/>
</p>
-->

---

## ✨ Key Features

-   **Full-Stack Architecture:** A robust backend powered by **Node.js/Express** and a dynamic, responsive frontend built with **Angular**.
-   **Inventory Management:** Efficiently track vehicle and parts inventory with CRUD (Create, Read, Update, Delete) functionality.
-   **Maintenance Workflows:** Manage and monitor vehicle maintenance schedules and histories.
-   **Secure Authentication:** Utilizes **JSON Web Tokens (JWT)** for secure user authentication and protected API routes.
-   **Relational Database:** Leverages **PostgreSQL** for reliable, structured data storage and complex queries.
-   **RESTful API:** A well-structured API serves as the communication layer between the frontend and backend.

---

## 🛠️ Tech Stack

| Category      | Technology                                                                                                                              |
| :------------ | :-------------------------------------------------------------------------------------------------------------------------------------- |
| **Frontend**  | `Angular`, `TypeScript`, `HTML5`, `CSS3`                                                                                                |
| **Backend**   | `Node.js`, `Express.js`                                                                                                                 |
| **Database**  | `PostgreSQL`                                                                                                                            |
| **Auth**      | `JSON Web Tokens (JWT)`, `bcrypt`                                                                                                       |
| **Dev Tools** | `Angular CLI`, `Nodemon`                                                                                                                |

---

## 🚀 Getting Started

Follow these instructions to get a copy of the project up and running on your local machine for development and testing purposes.

### Prerequisites

You must have the following software installed on your machine:
-   [Node.js](https://nodejs.org/en/) (which includes npm)
-   [Angular CLI](https://angular.io/cli)
-   [PostgreSQL](https://www.postgresql.org/download/)

### Installation & Setup

1.  **Clone the Repository**
    ```sh
    git clone https://github.com/YOUR_USERNAME/renault-parts-management.git
    cd renault-parts-management
    ```

2.  **Setup the PostgreSQL Database**
    -   Start your PostgreSQL server.
    -   Create a new database. For this project, the default name is `svn_db`.
    -   (Optional) Run any necessary SQL scripts to create tables (if you have them).

3.  **Configure the Backend**
    ```sh
    # Navigate to the backend directory
    cd backend

    # Install dependencies
    npm install

    # Create a .env file from the example template
    cp .env.example .env
    ```
    -   Now, open the newly created `.env` file and fill in your database credentials and a unique `JWT_SECRET`.

4.  **Configure the Frontend**
    ```sh
    # Navigate back to the root and then to the frontend directory
    cd ../frontend

    # Install dependencies
    npm install
    ```

---

## ▶️ How to Run the Application

The backend server and frontend client must be run in **separate terminals**.

1.  **Start the Backend Server**
    ```sh
    # In the /backend directory
    npm run start  # Or npm run dev, if you have a nodemon script
    ```
    The server will start, typically on `http://localhost:3000`.

2.  **Start the Frontend Application**
    ```sh
    # In the /frontend directory
    ng serve
    ```
    The Angular development server will start. Open your browser and navigate to `http://localhost:4200/`.

The application should now be fully functional.

---